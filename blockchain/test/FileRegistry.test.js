const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("FileRegistry Smart Contract Unit Tests", function () {
  let fileRegistry;
  let deployer;
  let user1;
  let user2;

  const validFileId = "file_uuid_99001";
  const validIpfsCid = "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
  const validSha256Hash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const tamperedHash = "a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e";

  const validEncryptedAesKey = "4a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b1122334455667788";
  const validKeyIv = "0102030405060708090a0b0c";
  const validKeyAuthTag = "aabbccddeeff00112233445566778899";
  const validFileIv = "1112131415161718191a1b1c";
  const validFileAuthTag = "99887766554433221100ffeeddccbbaa";

  beforeEach(async function () {
    [deployer, user1, user2] = await ethers.getSigners();
    const FileRegistryFactory = await ethers.getContractFactory("FileRegistry");
    fileRegistry = await FileRegistryFactory.deploy();
    await fileRegistry.waitForDeployment();
  });

  it("1. Contract deployment: Should assign contractOwner to deployer address", async function () {
    expect(await fileRegistry.contractOwner()).to.equal(deployer.address);
    expect(await fileRegistry.getFileCount()).to.equal(0);
  });

  it("2. File registration: Should successfully register a new file record with on-chain AES key data", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
      validFileId,
      validIpfsCid,
      validSha256Hash,
      validEncryptedAesKey,
      validKeyIv,
      validKeyAuthTag,
      validFileIv,
      validFileAuthTag
    );

    const count = await fileRegistry.getFileCount();
    expect(count).to.equal(1);
  });

  it("3. Duplicate file rejection: Should revert when registering duplicate fileId", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
      validFileId,
      validIpfsCid,
      validSha256Hash,
      validEncryptedAesKey,
      validKeyIv,
      validKeyAuthTag,
      validFileIv,
      validFileAuthTag
    );

    await expect(
      fileRegistry.connect(user2)["registerFile(string,string,string,string,string,string,string,string)"](
        validFileId,
        validIpfsCid,
        validSha256Hash,
        validEncryptedAesKey,
        validKeyIv,
        validKeyAuthTag,
        validFileIv,
        validFileAuthTag
      )
    ).to.be.revertedWith("FileRegistry: Duplicate file registration prohibited");
  });

  it("4. File retrieval: Should retrieve complete file record tuple with on-chain AES key parameters", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
      validFileId,
      validIpfsCid,
      validSha256Hash,
      validEncryptedAesKey,
      validKeyIv,
      validKeyAuthTag,
      validFileIv,
      validFileAuthTag
    );

    const record = await fileRegistry.getFile(validFileId);

    expect(record.ipfsCid).to.equal(validIpfsCid);
    expect(record.sha256Hash).to.equal(validSha256Hash);
    expect(record.encryptedAesKey).to.equal(validEncryptedAesKey);
    expect(record.keyIv).to.equal(validKeyIv);
    expect(record.keyAuthTag).to.equal(validKeyAuthTag);
    expect(record.fileIv).to.equal(validFileIv);
    expect(record.fileAuthTag).to.equal(validFileAuthTag);
    expect(record.owner).to.equal(user1.address);
    expect(record.timestamp).to.be.greaterThan(0);
    expect(record.exists).to.be.true;
  });

  it("5. Key Data helper: Should retrieve only enveloped AES key parameters", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
      validFileId,
      validIpfsCid,
      validSha256Hash,
      validEncryptedAesKey,
      validKeyIv,
      validKeyAuthTag,
      validFileIv,
      validFileAuthTag
    );

    const keyData = await fileRegistry.getFileKeyData(validFileId);
    expect(keyData.encryptedAesKey).to.equal(validEncryptedAesKey);
    expect(keyData.keyIv).to.equal(validKeyIv);
    expect(keyData.keyAuthTag).to.equal(validKeyAuthTag);
    expect(keyData.fileIv).to.equal(validFileIv);
    expect(keyData.fileAuthTag).to.equal(validFileAuthTag);
  });

  it("6. Hash retrieval & Verification: Should verify candidate hash against stored hash", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
      validFileId,
      validIpfsCid,
      validSha256Hash,
      validEncryptedAesKey,
      validKeyIv,
      validKeyAuthTag,
      validFileIv,
      validFileAuthTag
    );

    // Verify matching hash
    const [isMatch, canonicalHash] = await fileRegistry.verifyFile(validFileId, validSha256Hash);
    expect(isMatch).to.be.true;
    expect(canonicalHash).to.equal(validSha256Hash);

    // Verify tampered hash
    const [isMatchTampered, _] = await fileRegistry.verifyFile(validFileId, tamperedHash);
    expect(isMatchTampered).to.be.false;

    // Helper getter test
    const storedHashOnly = await fileRegistry.getFileHash(validFileId);
    expect(storedHashOnly).to.equal(validSha256Hash);
  });

  it("7. Backwards compatibility: Should allow 3-parameter registration", async function () {
    await fileRegistry.connect(user1)["registerFile(string,string,string)"](validFileId, validIpfsCid, validSha256Hash);

    const record = await fileRegistry.getFile(validFileId);
    expect(record.ipfsCid).to.equal(validIpfsCid);
    expect(record.sha256Hash).to.equal(validSha256Hash);
    expect(record.encryptedAesKey).to.equal("");
    expect(record.owner).to.equal(user1.address);
    expect(record.exists).to.be.true;
  });

  it("8. Invalid file handling: Should revert on empty strings or invalid hash lengths or non-existent files", async function () {
    // Non-existent file retrieval
    await expect(fileRegistry.getFile("non_existent_id")).to.be.revertedWith(
      "FileRegistry: File record does not exist"
    );

    // Empty fileId
    await expect(
      fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
        "",
        validIpfsCid,
        validSha256Hash,
        validEncryptedAesKey,
        validKeyIv,
        validKeyAuthTag,
        validFileIv,
        validFileAuthTag
      )
    ).to.be.revertedWith("FileRegistry: fileId cannot be empty");

    // Invalid SHA-256 hash length (< 64 characters)
    await expect(
      fileRegistry.connect(user1)["registerFile(string,string,string,string,string,string,string,string)"](
        validFileId,
        validIpfsCid,
        "short_hash",
        validEncryptedAesKey,
        validKeyIv,
        validKeyAuthTag,
        validFileIv,
        validFileAuthTag
      )
    ).to.be.revertedWith("FileRegistry: Invalid SHA-256 length, expected 64 hex characters");
  });
});
