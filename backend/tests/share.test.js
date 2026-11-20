const request = require("supertest");
const app = require("../src/app");
const { prisma, connectDB, disconnectDB } = require("../src/config/database");
const encryptionService = require("../src/services/encryption/encryption.service");
const hashService = require("../src/services/hashing/hash.service");
const blockchainService = require("../src/services/blockchain/blockchain.service");
const ipfsService = require("../src/services/ipfs/ipfs.service");

describe("Access Control & File Sharing (Share & Revoke) Integration Tests", () => {
  let ownerToken = "";
  let ownerId = "";
  let recipientToken = "";
  let recipientId = "";
  let unauthorizedToken = "";
  let unauthorizedId = "";

  const ownerUser = {
    name: "Dr. Alice Owner",
    email: `alice_${Date.now()}@university.edu`,
    password: "Password123!"
  };

  const recipientUser = {
    name: "Dr. Bob Recipient",
    email: `bob_${Date.now()}@university.edu`,
    password: "Password123!"
  };

  const unauthorizedUser = {
    name: "Eve Attacker",
    email: `eve_${Date.now()}@university.edu`,
    password: "Password123!"
  };

  const samplePdfBuffer = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [ 3 0 R ] /Count 1 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"
  );

  let sampleFileRecord;
  let fileKey;
  let encryptedAesKey;
  let keyIv;
  let keyAuthTag;
  let fileIv;
  let fileAuthTag;
  let sha256Hash;
  let encryptedBuffer;

  beforeAll(async () => {
    await connectDB();

    // 1. Register Owner
    const ownerRes = await request(app).post("/api/auth/register").send(ownerUser);
    ownerToken = ownerRes.body.data.token;
    ownerId = ownerRes.body.data.user.id;

    // 2. Register Recipient
    const recipientRes = await request(app).post("/api/auth/register").send(recipientUser);
    recipientToken = recipientRes.body.data.token;
    recipientId = recipientRes.body.data.user.id;

    // 3. Register Unauthorized User
    const unauthRes = await request(app).post("/api/auth/register").send(unauthorizedUser);
    unauthorizedToken = unauthRes.body.data.token;
    unauthorizedId = unauthRes.body.data.user.id;

    // 4. Create sample encrypted file with on-chain key architecture
    fileKey = encryptionService.generateFileKey();
    const encResult = encryptionService.encryptFile(samplePdfBuffer, fileKey);
    encryptedBuffer = encResult.encryptedBuffer;
    fileIv = encResult.iv;
    fileAuthTag = encResult.authTag;
    sha256Hash = hashService.calculateSHA256(encryptedBuffer);

    const wrapResult = encryptionService.wrapFileKey(fileKey);
    encryptedAesKey = wrapResult.encryptedAesKey;
    keyIv = wrapResult.keyIv;
    keyAuthTag = wrapResult.keyAuthTag;

    const fileId = `file_share_test_${Date.now()}`;
    const ipfsCid = `QmShareTestCid_${Date.now()}`;

    sampleFileRecord = await prisma.file.create({
      data: {
        fileId,
        originalFileName: "Collaborative_Project.pdf",
        mimeType: "application/pdf",
        fileSize: BigInt(encryptedBuffer.length),
        ownerId,
        ipfsCid,
        sha256Hash,
        blockchainTxHash: "0x1234567890abcdef"
      }
    });

    // Mock Blockchain & IPFS
    jest.spyOn(blockchainService, "getOnChainFile").mockResolvedValue({
      fileId,
      ipfsCid,
      sha256Hash,
      encryptedAesKey,
      keyIv,
      keyAuthTag,
      fileIv,
      fileAuthTag,
      owner: ownerId,
      timestamp: Math.floor(Date.now() / 1000),
      exists: true
    });

    jest.spyOn(ipfsService, "downloadEncryptedFile").mockResolvedValue(encryptedBuffer);
  });

  afterAll(async () => {
    if (ownerId || recipientId || unauthorizedId) {
      await prisma.fileAccess.deleteMany();
      await prisma.file.deleteMany({ where: { ownerId } });
      await prisma.user.deleteMany({
        where: { id: { in: [ownerId, recipientId, unauthorizedId] } }
      });
    }
    await disconnectDB();
  });

  it("1. Before sharing: Recipient cannot download file (403 Forbidden)", async () => {
    const res = await request(app)
      .get(`/api/files/${sampleFileRecord.fileId}/download`)
      .set("Authorization", `Bearer ${recipientToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("2. Non-owner cannot share file (403 Forbidden)", async () => {
    const res = await request(app)
      .post(`/api/files/${sampleFileRecord.fileId}/share`)
      .set("Authorization", `Bearer ${unauthorizedToken}`)
      .send({ recipientEmail: recipientUser.email });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("3. Owner cannot share file with self (400 Bad Request)", async () => {
    const res = await request(app)
      .post(`/api/files/${sampleFileRecord.fileId}/share`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ recipientEmail: ownerUser.email });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.message).toContain("yourself");
  });

  it("4. Sharing with non-existent user email fails (404 Not Found)", async () => {
    const res = await request(app)
      .post(`/api/files/${sampleFileRecord.fileId}/share`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ recipientEmail: "non_existent_ghost_user@university.edu" });

    expect(res.statusCode).toBe(404);
    expect(res.body.error.message).toContain("not found");
  });

  it("5. Owner successfully grants file access to Recipient by email", async () => {
    const res = await request(app)
      .post(`/api/files/${sampleFileRecord.fileId}/share`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ recipientEmail: recipientUser.email });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain(recipientUser.email);
    expect(res.body.data.userId).toBe(recipientId);
  });

  it("6. Duplicate share request returns idempotent success", async () => {
    const res = await request(app)
      .post(`/api/files/${sampleFileRecord.fileId}/share`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ recipientEmail: recipientUser.email });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain("already shared");
  });

  it("7. Shared file now appears in Recipient's dashboard file list", async () => {
    const res = await request(app)
      .get("/api/files")
      .set("Authorization", `Bearer ${recipientToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);

    const found = res.body.data.find((f) => f.fileId === sampleFileRecord.fileId);
    expect(found).toBeDefined();
    expect(found.isOwner).toBe(false);
  });

  it("8. Recipient can now download and decrypt the shared file successfully", async () => {
    const res = await request(app)
      .get(`/api/files/${sampleFileRecord.fileId}/download`)
      .set("Authorization", `Bearer ${recipientToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.headers["x-integrity-status"]).toBe("VERIFIED_ON_BLOCKCHAIN");
    expect(res.body.equals(samplePdfBuffer)).toBe(true);
  });

  it("9. Owner can list all shared users for the file", async () => {
    const res = await request(app)
      .get(`/api/files/${sampleFileRecord.fileId}/shared-users`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.sharedUsers).toBeDefined();
    expect(res.body.data.sharedUsers.length).toBe(1);
    expect(res.body.data.sharedUsers[0].email).toBe(recipientUser.email);
  });

  it("10. Owner successfully revokes file access from Recipient", async () => {
    const res = await request(app)
      .delete(`/api/files/${sampleFileRecord.fileId}/share/${recipientId}`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain("revoked");
  });

  it("11. After revocation: Recipient download is rejected immediately (403 Forbidden)", async () => {
    const res = await request(app)
      .get(`/api/files/${sampleFileRecord.fileId}/download`)
      .set("Authorization", `Bearer ${recipientToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });
});
