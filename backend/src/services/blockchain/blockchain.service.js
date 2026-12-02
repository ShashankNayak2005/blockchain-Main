const { ethers } = require("ethers");
const { getBlockchainConfig } = require("../../config/ethers");
const { AppError, BadRequestError, NotFoundError } = require("../../utils/errors");

const LEGACY_V1_ABI = [
  "function getFile(string _fileId) external view returns (string ipfsCid, string sha256Hash, address owner, uint256 timestamp, bool exists)",
  "function verifyFile(string _fileId, string _candidateHash) external view returns (bool isMatch, string canonicalHash)"
];

class BlockchainService {
  constructor() {
    this._contractInstance = null;
  }

  /**
   * Returns active Ethers.js contract instance connected to wallet provider.
   */
  getContract() {
    const { wallet, contractAddress, abi } = getBlockchainConfig();

    if (!contractAddress || contractAddress.trim().length === 0) {
      throw new AppError("Smart contract address is not configured in environment.", 500, "CONTRACT_NOT_DEPLOYED");
    }

    if (!abi || !Array.isArray(abi) || abi.length === 0) {
      throw new AppError("FileRegistry Smart contract ABI is not loaded.", 500, "ABI_MISSING");
    }

    try {
      this._contractInstance = new ethers.Contract(contractAddress.trim(), abi, wallet);
      return this._contractInstance;
    } catch (err) {
      throw new AppError(`Failed to instantiate Ethers contract: ${err.message}`, 500, "CONTRACT_INIT_FAILED");
    }
  }

  /**
   * Returns legacy V1 contract instance (read-only) for files uploaded prior to V2 migration.
   */
  _getLegacyContract(overrideAddress = null) {
    const { provider, legacyContractAddress } = getBlockchainConfig();
    const targetAddress = (overrideAddress || legacyContractAddress || "").trim();
    if (!targetAddress) return null;
    return new ethers.Contract(targetAddress, LEGACY_V1_ABI, provider);
  }

  /**
   * Attempts to retrieve a file record from the legacy V1 contract if missing on V2.
   */
  async _tryGetLegacyFile(cleanFileId, overrideAddress = null) {
    try {
      const legacyContract = this._getLegacyContract(overrideAddress);
      if (!legacyContract) return null;

      const record = await legacyContract.getFile(cleanFileId);
      const exists = record[4] !== undefined ? Boolean(record[4]) : Boolean(record.exists);
      if (!exists) return null;

      return {
        fileId: cleanFileId,
        ipfsCid: record[0] !== undefined ? record[0] : record.ipfsCid,
        sha256Hash: record[1] !== undefined ? record[1] : record.sha256Hash,
        encryptedAesKey: "",
        keyIv: "",
        keyAuthTag: "",
        fileIv: "",
        fileAuthTag: "",
        owner: record[2] !== undefined ? record[2] : record.owner,
        timestamp: Number(record[3] !== undefined ? record[3] : (record.timestamp || 0)),
        exists: true,
        isLegacyContract: true
      };
    } catch (_) {
      return null;
    }
  }

  /**
   * Registers file metadata, SHA-256 hash, and enveloped AES key parameters on the Ethereum blockchain.
   * 
   * @param {string} fileId - Public unique file UUID
   * @param {string} ipfsCid - IPFS Content Identifier
   * @param {string} sha256Hash - 64-character SHA-256 digest of encrypted PDF
   * @param {object|string} [keyDataOrOwner] - Key package object { encryptedAesKey, keyIv, keyAuthTag, fileIv, fileAuthTag } or legacy owner string
   * @param {object} [optionalKeyData] - Key package if owner was passed as 4th argument
   * @returns {Promise<{ success: boolean, transactionHash: string, blockNumber: number, fileId: string, ipfsCid: string, sha256Hash: string }>}
   */
  async registerFileOnBlockchain(fileId, ipfsCid, sha256Hash, keyDataOrOwner = null, optionalKeyData = null) {
    // Input Validation
    if (!fileId || typeof fileId !== "string" || fileId.trim().length === 0) {
      throw new BadRequestError("Valid fileId is required for blockchain registration.");
    }

    if (!ipfsCid || typeof ipfsCid !== "string" || ipfsCid.trim().length === 0) {
      throw new BadRequestError("Valid ipfsCid is required for blockchain registration.");
    }

    if (!sha256Hash || typeof sha256Hash !== "string" || sha256Hash.trim().length !== 64) {
      throw new BadRequestError("Valid 64-character hex SHA-256 digest is required for blockchain registration.");
    }

    const cleanFileId = fileId.trim();
    const cleanIpfsCid = ipfsCid.trim();
    const cleanSha256Hash = sha256Hash.trim();

    // Determine key package from parameters
    let keyPackage = {};
    if (keyDataOrOwner && typeof keyDataOrOwner === "object") {
      keyPackage = keyDataOrOwner;
    } else if (optionalKeyData && typeof optionalKeyData === "object") {
      keyPackage = optionalKeyData;
    }

    const encryptedAesKey = (keyPackage.encryptedAesKey || "").trim();
    const keyIv = (keyPackage.keyIv || "").trim();
    const keyAuthTag = (keyPackage.keyAuthTag || "").trim();
    const fileIv = (keyPackage.fileIv || keyPackage.iv || "").trim();
    const fileAuthTag = (keyPackage.fileAuthTag || keyPackage.authTag || "").trim();

    try {
      const contract = this.getContract();

      let tx;
      // If encrypted key data is provided, invoke the 8-parameter registerFile
      if (encryptedAesKey) {
        tx = await contract["registerFile(string,string,string,string,string,string,string,string)"](
          cleanFileId,
          cleanIpfsCid,
          cleanSha256Hash,
          encryptedAesKey,
          keyIv,
          keyAuthTag,
          fileIv,
          fileAuthTag
        );
      } else {
        // Fallback to legacy 3-parameter overload
        tx = await contract["registerFile(string,string,string)"](
          cleanFileId,
          cleanIpfsCid,
          cleanSha256Hash
        );
      }

      const receipt = await tx.wait();

      return {
        success: true,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        fileId: cleanFileId,
        ipfsCid: cleanIpfsCid,
        sha256Hash: cleanSha256Hash
      };
    } catch (error) {
      console.error(`❌ Blockchain registration failed for fileId [${cleanFileId}]:`, error.message);

      // Node connection errors
      if (error.code === "ECONNREFUSED" || (error.message && error.message.includes("could not detect network"))) {
        throw new AppError("Blockchain RPC network node is unavailable at configured URL.", 503, "BLOCKCHAIN_UNAVAILABLE");
      }

      // Reverted transaction handling (e.g. duplicate fileId)
      if (error.message && (error.message.includes("Duplicate file") || error.message.includes("already registered"))) {
        throw new AppError("Duplicate registration: File ID is already registered on blockchain.", 409, "DUPLICATE_BLOCKCHAIN_RECORD");
      }

      if (error.message && error.message.includes("execution reverted")) {
        const revertReason = error.reason || error.message;
        if (revertReason === "require(false)" || error.message.includes("no data present")) {
          throw new AppError(
            "Smart contract reverted without reason (require(false)). Verify CONTRACT_ADDRESS points to the V2 FileRegistry contract (0xAa2B05BC76e29aD054c09BdE8dfd41CFD575656D).",
            502,
            "BLOCKCHAIN_TX_REVERTED"
          );
        }
        throw new AppError(`Blockchain transaction reverted: ${revertReason}`, 400, "BLOCKCHAIN_TX_REVERTED");
      }

      throw new AppError(`Blockchain transaction failed: ${error.message}`, error.statusCode || 502, "BLOCKCHAIN_TX_FAILED");
    }
  }

  /**
   * Retrieves an on-chain file record including enveloped AES key parameters.
   * 
   * @param {string} fileId - Public unique file UUID
   * @returns {Promise<{ fileId: string, ipfsCid: string, sha256Hash: string, encryptedAesKey: string, keyIv: string, keyAuthTag: string, fileIv: string, fileAuthTag: string, owner: string, timestamp: number, exists: boolean }>}
   */
  async getFileFromBlockchain(fileId) {
    if (!fileId || typeof fileId !== "string" || fileId.trim().length === 0) {
      throw new BadRequestError("Valid fileId is required for blockchain lookup.");
    }

    const cleanFileId = fileId.trim();

    try {
      const contract = this.getContract();
      const record = await contract.getFile(cleanFileId);

      return {
        fileId: cleanFileId,
        ipfsCid: record[0] !== undefined ? record[0] : record.ipfsCid,
        sha256Hash: record[1] !== undefined ? record[1] : record.sha256Hash,
        encryptedAesKey: record[2] !== undefined ? record[2] : record.encryptedAesKey || "",
        keyIv: record[3] !== undefined ? record[3] : record.keyIv || "",
        keyAuthTag: record[4] !== undefined ? record[4] : record.keyAuthTag || "",
        fileIv: record[5] !== undefined ? record[5] : record.fileIv || "",
        fileAuthTag: record[6] !== undefined ? record[6] : record.fileAuthTag || "",
        owner: record[7] !== undefined ? record[7] : record.owner,
        timestamp: Number(record[8] !== undefined ? record[8] : (record.timestamp || 0)),
        exists: record[9] !== undefined ? Boolean(record[9]) : Boolean(record.exists)
      };
    } catch (error) {
      const isMissing = error.message && (error.message.includes("does not exist") || error.message.includes("record not found"));
      const isAbiMismatch = error.code === "BAD_DATA" || (error.message && error.message.includes("could not decode result data"));

      if (isMissing || isAbiMismatch) {
        // Fallback: Check legacy V1 contract (and active contract with V1 ABI if BAD_DATA occurred)
        const { contractAddress, legacyContractAddress } = getBlockchainConfig();
        const legacyRecord =
          (await this._tryGetLegacyFile(cleanFileId, legacyContractAddress)) ||
          (isAbiMismatch && contractAddress ? await this._tryGetLegacyFile(cleanFileId, contractAddress) : null);

        if (legacyRecord) {
          return legacyRecord;
        }
      }

      console.error(`❌ Blockchain lookup failed for fileId [${cleanFileId}]:`, error.message);

      if (isMissing) {
        throw new NotFoundError(`File record [${cleanFileId}] not found on blockchain.`);
      }

      if (error.code === "ECONNREFUSED" || (error.message && error.message.includes("could not detect network"))) {
        throw new AppError("Blockchain RPC network node is unavailable.", 503, "BLOCKCHAIN_UNAVAILABLE");
      }

      throw new AppError(`Blockchain lookup query failed: ${error.message}`, 502, "BLOCKCHAIN_QUERY_FAILED");
    }
  }

  /**
   * Verifies downloaded file payload SHA-256 hash against the canonical on-chain hash.
   * PRE-DECRYPTION INTEGRITY VERIFICATION STEP!
   * 
   * @param {string} fileId - Public unique file UUID
   * @param {string} downloadedFileSha256 - Newly computed SHA-256 digest of downloaded IPFS payload
   * @returns {Promise<{ isVerified: boolean, fileId: string, downloadedHash: string, blockchainHash: string, matches: boolean, verifiedAt: string }>}
   */
  async verifyFileHash(fileId, downloadedFileSha256) {
    if (!fileId || typeof fileId !== "string" || fileId.trim().length === 0) {
      throw new BadRequestError("Valid fileId is required for verification.");
    }

    if (!downloadedFileSha256 || typeof downloadedFileSha256 !== "string" || downloadedFileSha256.trim().length !== 64) {
      throw new BadRequestError("Valid 64-character SHA-256 hash is required for verification.");
    }

    const cleanFileId = fileId.trim();
    const cleanDownloadedHash = downloadedFileSha256.trim().toLowerCase();

    try {
      const contract = this.getContract();
      const res = await contract.verifyFile(cleanFileId, cleanDownloadedHash);

      const isMatch = res[0] === true;
      const canonicalHash = res[1];

      return {
        isVerified: isMatch,
        matches: isMatch,
        fileId: cleanFileId,
        downloadedHash: cleanDownloadedHash,
        blockchainHash: canonicalHash,
        verifiedAt: new Date().toISOString()
      };
    } catch (error) {
      if (error.message && error.message.includes("does not exist")) {
        try {
          const legacyContract = this._getLegacyContract();
          if (legacyContract) {
            const legacyRes = await legacyContract.verifyFile(cleanFileId, cleanDownloadedHash);
            const isMatch = legacyRes[0] === true;
            return {
              isVerified: isMatch,
              matches: isMatch,
              fileId: cleanFileId,
              downloadedHash: cleanDownloadedHash,
              blockchainHash: legacyRes[1],
              verifiedAt: new Date().toISOString()
            };
          }
        } catch (_) {
          // Proceed to NotFoundError
        }
      }

      console.error(`❌ On-chain hash verification failed for fileId [${cleanFileId}]:`, error.message);

      if (error instanceof AppError) throw error;
      if (error.message && error.message.includes("does not exist")) {
        throw new NotFoundError(`Cannot verify hash: File record [${cleanFileId}] does not exist on blockchain.`);
      }

      throw new AppError(`Blockchain verification query failed: ${error.message}`, 502, "BLOCKCHAIN_VERIFY_FAILED");
    }
  }

  // Aliases for backwards compatibility
  async registerFileOnChain(fileId, ipfsCid, sha256Hash, keyPackage = null) {
    return this.registerFileOnBlockchain(fileId, ipfsCid, sha256Hash, keyPackage);
  }

  async getOnChainFile(fileId) {
    return this.getFileFromBlockchain(fileId);
  }

  async verifyOnChainHash(fileId, candidateHash) {
    return this.verifyFileHash(fileId, candidateHash);
  }
}

module.exports = new BlockchainService();
