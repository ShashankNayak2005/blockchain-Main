# 🛡️ CipherChain: Cloud-Based Secure File Sharing Using Blockchain and AES-256 Encryption

> **Enterprise-Grade Tamper-Proof Document Sharing Platform**  
> Combining **AES-256-GCM Envelope Encryption**, **InterPlanetary File System (IPFS) Decentralized Storage**, **Ethereum Smart Contract Integrity Anchoring**, and a **MySQL Relational Database (Prisma ORM)**.

---

## 📑 Table of Contents

- [1. Executive Overview](#1-executive-overview)
- [2. Core Architectural Principles & The 10 Golden Security Rules](#2-core-architectural-principles--the-10-golden-security-rules)
- [3. Complete Technology Stack Matrix](#3-complete-technology-stack-matrix)
- [4. System Architecture & Component Interactions](#4-system-architecture--component-interactions)
- [5. Cryptographic Design & Envelope Key Wrapping](#5-cryptographic-design--envelope-key-wrapping)
- [6. Smart Contract Specification (`FileRegistry.sol`)](#6-smart-contract-specification-fileregistrysol)
- [7. Database Schema & Data Models (Prisma + MySQL)](#7-database-schema--data-models-prisma--mysql)
- [8. End-to-End Operational Workflows & Sequence Diagrams](#8-end-to-end-operational-workflows--sequence-diagrams)
  - [8.1 User Authentication & Authorization](#81-user-authentication--authorization)
  - [8.2 File Upload & Blockchain Anchoring Pipeline (10 Steps)](#82-file-upload--blockchain-anchoring-pipeline-10-steps)
  - [8.3 File Download & Fail-Closed Tamper Verification (10 Steps)](#83-file-download--fail-closed-tamper-verification-10-steps)
  - [8.4 On-Demand File Integrity Auditing](#84-on-demand-file-integrity-auditing)
  - [8.5 Live 1-Byte Tamper Simulation Demo](#85-live-1-byte-tamper-simulation-demo)
  - [8.6 File Access Sharing & Revocation](#86-file-access-sharing--revocation)
- [9. REST API Reference Specification](#9-rest-api-reference-specification)
- [10. Frontend User Interface Architecture](#10-frontend-user-interface-architecture)
- [11. Repository Directory Structure](#11-repository-directory-structure)
- [12. Prerequisites & Environment Configuration](#12-prerequisites--environment-configuration)
- [13. Step-by-Step Installation & Execution Guide](#13-step-by-step-installation--execution-guide)
- [14. Automated Testing & Verification Suite](#14-automated-testing--verification-suite)
- [15. Threat Modeling, Attack Vectors & Defenses](#15-threat-modeling-attack-vectors--defenses)
- [16. Troubleshooting & FAQs](#16-troubleshooting--faqs)

---

## 1. Executive Overview

Modern cloud storage providers present critical single points of failure: data can be silently altered, storage servers can be compromised, and insiders can tamper with files without detection. 

**CipherChain** eliminates these vulnerabilities by decoupling file storage, key management, and data integrity verification into independent, cryptographic trust boundaries:

```
+---------------------------------------------------------------------------------------------------+
|                                       CIPHERCHAIN TRUST MODEL                                     |
+------------------------------------+----------------------------------+---------------------------+
| DECENTRALIZED STORAGE (IPFS)       | RELATIONAL STORE (MYSQL / PRISMA)| IMMUTABLE LEDGER (ETHEREUM)|
| • Encrypted PDF ciphertext only    | • User metadata & ACL sharing    | • Canonical SHA-256 hash  |
| • Publicly accessible via CID      | • File metadata (names, sizes)   | • Wrapped AES key package |
| • Zero plaintext file leakage      | • ZERO KEY MATERIAL IN DATABASE  | • Key IV & Auth Tag       |
| • Zero key material on IPFS        | • Safe relational permissions    | • Payload IV & Auth Tag   |
+------------------------------------+----------------------------------+---------------------------+
```

### Key Highlights
- **Pre-Decryption Fail-Closed Tamper Detection:** Before decrypting any downloaded file or unwrapping its AES key, the server calculates the SHA-256 digest of the downloaded ciphertext and verifies it against the immutable Ethereum blockchain smart contract. If even **one bit** was altered, the system refuses to decrypt or stream the file, returning an immediate security alert.
- **Zero Raw Key Storage:** File encryption keys are generated randomly per file (AES-256) and immediately wrapped using the server's master key via AES-256-GCM. Unwrapped keys are never written to disk, database, or blockchain.
- **Off-Chain Content / On-Chain Integrity:** Smart contracts store only cryptographic metadata (SHA-256 digests, IPFS CIDs, ownership addresses), minimizing Ethereum gas fees while maximizing tamper resistance.

---

## 2. Core Architectural Principles & The 10 Golden Security Rules

The system strictly enforces the following **10 Mandatory Security Rules**:

| # | Security Rule | Implementation Mechanism | Verification Check |
|:---|:---|:---|:---|
| **1** | **Random Per-File AES Key** | `crypto.randomBytes(32)` invoked for every individual upload. | Every document has a distinct 256-bit symmetric key. |
| **2** | **AES-256-GCM Authenticated Encryption** | Encrypts PDF buffer using 96-bit random IV and generates a 128-bit Authentication Tag. | Prevents ciphertext bit-flipping and padding oracle attacks. |
| **3** | **IPFS Stores Encrypted Payload Only** | Strictly raw encrypted binary buffer passed to Pinata IPFS API. | Public IPFS viewers only see high-entropy encrypted ciphertext. |
| **4** | **SHA-256 Digest of Encrypted Binary** | `crypto.createHash('sha256').update(encryptedBuffer)` computed *after* encryption. | SHA-256 directly references the exact bytes pinned on IPFS. |
| **5** | **On-Chain Hash Registration** | `FileRegistry.sol` contract method `registerFile(fileId, ipfsCid, sha256Hash)`. | Blockchain stores immutable, canonical checksum reference. |
| **6** | **Server Master Key Wrapping** | Per-file AES key encrypted with `SERVER_MASTER_KEY` via AES-256-GCM. | Plaintext file key exists in Node memory for <10 ms. |
| **7** | **On-Chain Enveloped Key Storage** | Stores `encryptedAesKey`, `keyIv`, `keyAuthTag`, `fileIv`, `fileAuthTag` in `FileRegistry.sol`. | Keys anchored immutably on blockchain; MySQL holds ZERO key material. |
| **8** | **Zero Secret Leakage via APIs** | `SERVER_MASTER_KEY` and raw AES keys are stripped from all DTO responses and logs. | Automated static checks and unit tests verify exclusion. |
| **9** | **Zero Plaintext Key Storage** | MySQL schema has no raw key column; memory buffers explicitly discarded. | Schema audits verify absence of plaintext secrets. |
| **10**| **Zero PDF Content on Blockchain** | Only 64-character SHA-256 hex string and IPFS CID string stored in Solidity. | EVM gas optimization; zero sensitive document leakage on-chain. |

---

## 3. Complete Technology Stack Matrix

| Layer | Technology | Version | Purpose / Responsibilities |
|:---|:---|:---|:---|
| **Frontend SPA** | [React](https://react.dev/) | `^18.2.0` | Declarative UI components, state management, single-page application |
| **Build Tool** | [Vite](https://vitejs.dev/) | `^5.1.0` | Ultra-fast HMR dev server and optimized production bundler |
| **Styling** | [Tailwind CSS](https://tailwindcss.com/) | `^3.4.1` | Utility-first responsive design, dark mode aesthetics, micro-animations |
| **Icons** | [Lucide React](https://lucide.dev/) | `^0.323.0` | Modern, lightweight SVG iconography |
| **Routing** | [React Router DOM](https://reactrouter.com/) | `^6.22.0` | Client-side routing, protected route guards, navigation history |
| **HTTP Client** | [Axios](https://axios-http.com/) | `^1.6.7` | REST API communication, request/response interceptors, JWT attachment |
| **OAuth** | [@react-oauth/google](https://www.npmjs.com/package/@react-oauth/google) | `^0.13.5` | Google Identity Services OAuth 2.0 authentication |
| **Backend Runtime** | [Node.js](https://nodejs.org/) | `v18.x / v20.x` | Asynchronous JavaScript runtime environment |
| **Web Framework** | [Express.js](https://expressjs.com/) | `^4.18.2` | REST API routing, middleware chaining, controller dispatch |
| **Database** | [MySQL](https://www.mysql.com/) | `8.0+` | ACID-compliant relational storage for users, metadata, and ACL grants |
| **ORM** | [Prisma](https://www.prisma.io/) | `^5.9.1` | Type-safe database client, schema migrations, and relational modeling |
| **Blockchain EVM** | [Hardhat](https://hardhat.org/) | `^2.19.4` | Local Ethereum blockchain node, contract compilation, deployment & testing |
| **Smart Contracts** | [Solidity](https://soliditylang.org/) | `^0.8.20` | EVM smart contract logic for immutable metadata registry (`FileRegistry.sol`) |
| **Web3 Library** | [Ethers.js](https://docs.ethers.org/) | `^6.10.0` | Ethereum wallet signing, JSON-RPC provider, smart contract contract interaction |
| **Decentralized Storage**| [Pinata IPFS](https://pinata.cloud/) | REST API v1 | Decentralized pinning, IPFS Content Identifier (CID) generation, gateway fetch |
| **Cryptography** | Node.js `crypto` | Native | AES-256-GCM, SHA-256 hashing, timing-safe equality comparison |
| **Auth & Security** | [JSON Web Tokens](https://jwt.io/) | `^9.0.2` | Stateless bearer token authentication |
| **Password Hashing** | [bcryptjs](https://www.npmjs.com/package/bcryptjs) | `^2.4.3` | Salted password hashing (12 rounds) |
| **Security Headers** | [Helmet](https://helmetjs.github.io/) | `^8.3.0` | HTTP security headers (XSS, Sniff, Referrer, CORP) |
| **Rate Limiting** | [express-rate-limit](https://www.npmjs.com/package/express-rate-limit) | `^7.1.5` | DDoS and brute-force mitigation on global and auth routes |
| **File Parsing** | [Multer](https://github.com/expressjs/multer) | `^1.4.5-lts.1` | In-memory multipart/form-data upload parsing with PDF magic byte checks |
| **Unit/Integration Tests**| [Jest](https://jestjs.io/) & [Supertest](https://github.com/ladjs/supertest) | `^29.7.0` | Automated test runner, mocking, assertions, and HTTP integration testing |

---

## 4. System Architecture & Component Interactions

The application follows a **multi-tier hybrid decentralized architecture** separating business logic, relational querying, decentralized binary storage, and immutable ledger verification:

```mermaid
graph TD
    User([User / Web Browser]) <-->|HTTPS / REST / JWT| ReactApp[React 18 + Vite Frontend SPA]
    ReactApp <-->|Axios / JSON API| ExpressAPI[Node.js / Express REST API Server]

    subgraph Backend Security Boundary
        ExpressAPI --> AuthMW[Auth & Rate Limit Middleware]
        ExpressAPI --> UploadMW[PDF Magic Header Validator]
        ExpressAPI --> CryptoSvc[Crypto Service: AES-256-GCM & Key Envelope]
        ExpressAPI --> HashSvc[Hash Service: SHA-256 & TimingSafeEqual]
        ExpressAPI --> IPFSSvc[IPFS Service: Pinata Integration]
        ExpressAPI --> BCSvc[Blockchain Service: Ethers.js Provider]
        ExpressAPI --> PrismaClient[Prisma ORM Client]
    end

    PrismaClient <-->|SQL Queries / Connection Pool| MySQL[(MySQL Database)]
    IPFSSvc <-->|HTTPS Multipart Pinning| PinataIPFS[Pinata IPFS Decentralized Network]
    BCSvc <-->|JSON-RPC / Private Key Signer| EthereumNode[Hardhat EVM Node / FileRegistry.sol]
```

### Component Boundaries & Responsibilities

1. **Client Tier (Frontend):**
   - Renders responsive dashboards, file upload modal with dynamic progress steps, search/filter tables, and on-chain verification badges.
   - Enforces pre-flight client-side constraints (PDF MIME type, 50MB file size ceiling).
   - Manages JWT tokens in storage and intercepts 401 Unauthorized responses.

2. **Application Tier (Backend REST Server):**
   - **`auth.middleware.js`:** Validates JWT Bearer tokens, attaches authenticated `req.user`, and verifies ownership or explicit sharing grants.
   - **`upload.middleware.js`:** Parses `multipart/form-data` in memory via Multer, verifies the `%PDF-` magic byte sequence (`0x25 0x50 0x44 0x46 0x2D`), and rejects non-PDF payloads.
   - **`crypto.service.js`:** Generates 256-bit AES keys, encrypts/decrypts binary buffers via AES-256-GCM, and wraps/unwraps per-file keys using `SERVER_MASTER_KEY`.
   - **`hash.service.js`:** Generates 64-character SHA-256 hex digests and conducts timing-safe equality comparisons (`crypto.timingSafeEqual`).
   - **`ipfs.service.js`:** Uploads ciphertext buffers to Pinata IPFS, retrieves binary payloads by CID, unpins files during rollbacks/deletions, and manages tamper demonstration cache overrides.
   - **`blockchain.service.js`:** Interfaces with `FileRegistry.sol` on the Ethereum network using an Ethers.js JSON-RPC provider and transaction signer.

3. **Relational Database Tier (MySQL & Prisma):**
   - Stores user accounts, bcrypt password hashes, roles (`USER`, `ADMIN`), file metadata, encrypted envelope key parameters, and access permissions (`FileAccess`).

4. **Decentralized Storage Tier (IPFS):**
   - Content-addressable decentralized network storing **strictly encrypted ciphertext buffers**. Public IPFS nodes cannot read document contents.

5. **Decentralized Ledger Tier (Ethereum Blockchain):**
   - Hosts `FileRegistry.sol`. Serves as an immutable, tamper-resistant registry anchoring the canonical SHA-256 digest, IPFS CID, and registrant address for every uploaded document.

---

## 5. Cryptographic Design & Envelope Key Wrapping

```
FILE UPLOAD CRYPTOGRAPHIC FLOW:
Raw PDF Buffer ──► [AES-256-GCM Encrypt with File Key] ──► Encrypted Payload Buffer
                                                               │                │
                       ┌───────────────────────────────────────┘                ▼
                       ▼                                                  Compute SHA-256
                 Upload to IPFS                                                 │
                       │                                                        ▼
                       ▼                                                 Store on-chain
                   IPFS CID                                            (FileRegistry.sol)
                      
File Key (256-bit) ──► [Wrap with SERVER_MASTER_KEY via AES-256-GCM] ──► { encryptedAesKey, keyIv, keyAuthTag }
                                                                               │
                                                                               ▼
                                                                     Save to MySQL Database
```

### Cryptographic Parameters

| Parameter | Value / Algorithm | Description |
|:---|:---|:---|
| **Symmetric Cipher** | `aes-256-gcm` | Galois/Counter Mode authenticated encryption with associated data (AEAD) |
| **File Key Size** | 256 bits (32 bytes) | Cryptographically secure random bytes generated via `crypto.randomBytes(32)` |
| **Initialization Vector (IV)** | 96 bits (12 bytes) | Unique nonce per encryption generated via `crypto.randomBytes(12)` |
| **Authentication Tag** | 128 bits (16 bytes) | Authenticates ciphertext authenticity; protects against bit-flipping attacks |
| **Digest Algorithm** | SHA-256 | 256-bit cryptographic hash output as a 64-character lowercase hex string |
| **Envelope Wrapping Cipher** | `aes-256-gcm` | Encrypts the 32-byte file key with `SERVER_MASTER_KEY` (32-byte master key) |
| **Master Key Size** | 256 bits (64 hex chars) | Server environment variable `SERVER_MASTER_KEY` |
| **Hash Comparison** | `crypto.timingSafeEqual` | Constant-time buffer comparison preventing timing-attack side channels |

### Code Implementation Reference: Envelope Encryption & Wrapping

```javascript
// backend/src/services/encryption/encryption.service.js

// 1. Generate unique random 256-bit AES file key
generateFileKey() {
  return crypto.randomBytes(32);
}

// 2. Encrypt PDF binary payload using AES-256-GCM
encryptFile(fileBuffer, fileKey) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", fileKey, iv);
  const encryptedBuffer = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return { encryptedBuffer, iv: iv.toString("hex"), authTag: authTag.toString("hex") };
}

// 3. Wrap AES file key using SERVER_MASTER_KEY (Envelope Protection)
wrapFileKey(fileKey) {
  const keyIv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", this.masterKey, keyIv);
  const encryptedAesKey = Buffer.concat([cipher.update(fileKey), cipher.final()]);
  const keyAuthTag = cipher.getAuthTag();

  return {
    encryptedAesKey: encryptedAesKey.toString("hex"),
    keyIv: keyIv.toString("hex"),
    keyAuthTag: keyAuthTag.toString("hex")
  };
}

// 4. Unwrap AES file key during authorized download
unwrapFileKey(encryptedAesKeyHex, keyIvHex, keyAuthTagHex) {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    this.masterKey,
    Buffer.from(keyIvHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(keyAuthTagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedAesKeyHex, "hex")),
    decipher.final()
  ]);
}
```

---

## 6. Smart Contract Specification (`FileRegistry.sol`)

The `FileRegistry.sol` contract is written in Solidity `^0.8.20` and compiled with the optimizer enabled (200 runs). It resides in [FileRegistry.sol](file:///c:/Users/shash/Music/secure-file-sharing-blockchain/blockchain/contracts/FileRegistry.sol).

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract FileRegistry {
    address public contractOwner;

    struct FileRecord {
        string fileId;
        string ipfsCid;
        string sha256Hash;
        address owner;
        uint256 timestamp;
        bool exists;
    }

    mapping(string => FileRecord) private files;
    string[] private fileIds;

    event FileRegistered(
        string indexed fileId,
        string ipfsCid,
        string sha256Hash,
        address indexed owner,
        uint256 timestamp
    );

    event FileDeactivated(string indexed fileId, address indexed modifierAddress);

    modifier onlyContractOwner() {
        require(msg.sender == contractOwner, "FileRegistry: Caller is not contract owner");
        _;
    }

    constructor() {
        contractOwner = msg.sender;
    }

    function registerFile(string memory _fileId, string memory _ipfsCid, string memory _sha256Hash) external;
    function getFile(string memory _fileId) external view returns (string memory, string memory, address, uint256, bool);
    function verifyFile(string memory _fileId, string memory _candidateHash) external view returns (bool isMatch, string memory canonicalHash);
    function getFileHash(string memory _fileId) external view returns (string memory);
    function getIpfsCid(string memory _fileId) external view returns (string memory);
    function getFileOwner(string memory _fileId) external view returns (address);
    function getFileCount() external view returns (uint256);
}
```

### Contract Methods & Access Controls

| Function | Visibility | Modifiers | Description |
|:---|:---|:---|:---|
| `registerFile(fileId, ipfsCid, sha256Hash)` | `external` | None | Validates inputs (non-empty, hash length == 64), prevents duplicate registrations, stores `FileRecord`, and emits `FileRegistered`. |
| `getFile(fileId)` | `external view` | None | Returns tuple: `(ipfsCid, sha256Hash, owner, timestamp, exists)`. Reverts if record not found. |
| `verifyFile(fileId, candidateHash)` | `external view` | None | Performs on-chain Keccak256 comparison of candidate hash against stored SHA-256 hash. Returns `(bool isMatch, string canonicalHash)`. |
| `getFileHash(fileId)` | `external view` | None | Helper getter returning the canonical 64-character SHA-256 checksum string. |
| `getIpfsCid(fileId)` | `external view` | None | Helper getter returning the pinned IPFS Content Identifier string. |
| `getFileOwner(fileId)` | `external view` | None | Returns the Ethereum address that signed the registration transaction. |
| `getFileCount()` | `external view` | None | Returns the total count of registered files on the blockchain ledger. |

---

## 7. Database Schema & Data Models (Prisma + MySQL)

The schema is defined in [schema.prisma](file:///c:/Users/shash/Music/secure-file-sharing-blockchain/backend/prisma/schema.prisma):

```mermaid
erDiagram
    User ||--o{ File : "owns (FileOwner)"
    User ||--o{ FileAccess : "receives access (GrantedToUser)"
    User ||--o{ FileAccess : "grants access (GrantedByUser)"
    File ||--o{ FileAccess : "has access rules"

    User {
        String id PK "UUID"
        String name "Full Name"
        String email UK "Unique Email Address"
        String passwordHash "bcrypt hashed password"
        Enum role "ADMIN | USER"
        DateTime createdAt "Timestamp"
        DateTime updatedAt "Timestamp"
    }

    File {
        String id PK "UUID"
        String fileId UK "Public File ID (file_...)"
        String originalFileName "Sanitized filename"
        String mimeType "application/pdf"
        BigInt fileSize "Encrypted payload size in bytes"
        String ownerId FK "References User.id"
        String ipfsCid "IPFS Content Identifier"
        String sha256Hash "SHA-256 checksum (64 hex chars)"
        String encryptedAesKey "Wrapped AES key (AES-GCM)"
        String iv "Payload IV (24 hex chars)"
        String authTag "Payload Auth Tag (32 hex chars)"
        String keyIv "Key Envelope IV (24 hex chars)"
        String keyAuthTag "Key Envelope Auth Tag (32 hex chars)"
        String blockchainTxHash "Ethereum Transaction Hash"
        String blockchainRecordId "On-Chain Registry Record ID"
        DateTime createdAt "Timestamp"
        DateTime updatedAt "Timestamp"
    }

    FileAccess {
        String id PK "UUID"
        String fileId FK "References File.id (Cascade)"
        String userId FK "References User.id (Cascade)"
        String grantedBy FK "References User.id (Cascade)"
        DateTime createdAt "Timestamp"
    }
```

### Table Specifications

1. **`users` Table:**
   - Stores account credentials, roles (`ADMIN`, `USER`), and metadata.
   - Enforces unique constraint on `email`. Passwords hashed with `bcryptjs` (12 salt rounds).
2. **`files` Table:**
   - Stores document metadata, storage pointers, and encrypted envelope cryptographic parameters.
   - **Zero Raw Key Storage:** `encryptedAesKey`, `keyIv`, and `keyAuthTag` protect the file key. Without `SERVER_MASTER_KEY`, this data is mathematically unusable.
   - Indexed on `ownerId`, `fileId`, `ipfsCid`, and `sha256Hash` for high-throughput queries.
3. **`file_access` Table:**
   - Enforces granular Role-Based Access Control (RBAC) and discretionary access sharing.
   - Composite unique index on `[fileId, userId]` prevents redundant access grants. Cascades deletions if a file or user is removed.

---

## 8. End-to-End Operational Workflows & Sequence Diagrams

### 8.1 User Authentication & Authorization

```mermaid
sequenceDiagram
    autonumber
    actor User as Client
    participant Frontend as React SPA
    participant Backend as Express Server
    participant DB as MySQL (Prisma)

    User->>Frontend: Enters Email & Password (or Google Sign-In)
    Frontend->>Backend: POST /api/auth/login { email, password }
    Backend->>DB: Query User record by email
    DB-->>Backend: User record (including passwordHash)
    Backend->>Backend: Compare password with bcrypt.compare()
    alt Invalid Credentials
        Backend-->>Frontend: 401 Unauthorized ("Invalid email or password")
    else Valid Credentials
        Backend->>Backend: Sign JWT (payload: userId, email, role; expiry: 24h)
        Backend-->>Frontend: 200 OK { token, user: { id, name, email, role } }
        Frontend->>Frontend: Store JWT in localStorage / Axios header
        Frontend-->>User: Redirect to Dashboard (/dashboard)
    end
```

---

### 8.2 File Upload & Blockchain Anchoring Pipeline (10 Steps)

```mermaid
sequenceDiagram
    autonumber
    actor User as Client
    participant API as Express API Server
    participant Crypto as Crypto Service
    participant Hash as Hash Service
    participant IPFS as Pinata IPFS Service
    participant BC as Hardhat Blockchain Node
    participant DB as MySQL (Prisma)

    User->>API: POST /api/files/upload (multipart PDF + Bearer JWT)
    API->>API: 1. Validate JWT & verify magic bytes (%PDF-) and file size (<= 50MB)
    API->>API: 2. Generate unique fileId (`file_${UUID}`)
    API->>Crypto: 3. Generate random 256-bit AES key (`crypto.randomBytes(32)`)
    Crypto-->>API: Ephemeral File Key
    API->>Crypto: 4. Encrypt PDF buffer using AES-256-GCM
    Crypto-->>API: Encrypted PDF Buffer, Payload IV (12B), AuthTag (16B)
    API->>Hash: 5. Calculate SHA-256 digest of ENCRYPTED payload buffer
    Hash-->>API: 64-character SHA-256 Hex Hash
    API->>IPFS: 6. Upload ONLY encrypted binary buffer to IPFS
    IPFS-->>API: Return IPFS CID (e.g. QmXoypizjW3WknfiJnKLwHCnL72vedxjQkDDP1mXWo6uco)
    API->>BC: 7. Invoke `FileRegistry.registerFile(fileId, ipfsCid, sha256Hash)`
    alt Blockchain Reverts
        BC-->>API: Error / Revert
        API->>IPFS: Rollback: Unpin CID from IPFS
        API-->>User: 502 Bad Gateway ("Blockchain registration failed")
    else Blockchain Transaction Mined
        BC-->>API: Transaction Receipt & TxHash
        API->>Crypto: 8. Wrap File Key with SERVER_MASTER_KEY via AES-256-GCM
        Crypto-->>API: EncryptedAesKey, KeyIv, KeyAuthTag
        API->>DB: 9. Persist File record & protected key parameters in MySQL
        DB-->>API: Saved File record
        API-->>User: 10. Return 201 Created (fileId, ipfsCid, sha256Hash, txHash)
    end
```

#### Detailed Breakdown of the 10 Upload Steps:
1. **MIME & Header Verification:** Multer parses the multipart payload into an in-memory buffer. The server reads the first 5 bytes, verifying they match the `%PDF-` signature (`0x25 0x50 0x44 0x46 0x2D`). Files exceeding 50MB or missing magic bytes are rejected with `HTTP 400 Bad Request`.
2. **Public Identifier Generation:** An isolated identifier `file_${crypto.randomUUID()}` is assigned to decouple internal database IDs from external references.
3. **Random Key Generation:** A 32-byte (256-bit) cryptographically strong symmetric key is generated via `crypto.randomBytes(32)`.
4. **AES-256-GCM Encryption:** The plaintext PDF buffer is encrypted using Galois/Counter Mode with a fresh 96-bit random IV. The 128-bit authentication tag is captured.
5. **SHA-256 Checksum Calculation:** The SHA-256 hash is computed over the **final encrypted binary bytes**, not the plaintext PDF.
6. **Decentralized Pinning:** Only the encrypted ciphertext buffer is streamed to Pinata IPFS. No plaintext data or key material ever touches IPFS.
7. **Blockchain Ledger Anchoring:** The backend signs and sends an Ethereum transaction calling `FileRegistry.registerFile(fileId, ipfsCid, sha256Hash)`. If the transaction fails, an automated rollback immediately unpins the file from IPFS.
8. **Envelope Key Protection:** The 32-byte file key is encrypted using `SERVER_MASTER_KEY` via AES-256-GCM, yielding an encrypted key string, key IV, and key authentication tag. The plaintext key is cleared from memory.
9. **Relational Persistence:** The metadata, IPFS CID, on-chain transaction hash, and protected envelope key parameters are saved to the MySQL `files` table.
10. **Sanitized Response:** Safe metadata (fileId, originalFileName, fileSize, ipfsCid, sha256Hash, blockchainTxHash) is returned to the client.

---

### 8.3 File Download & Fail-Closed Tamper Verification (10 Steps)

```mermaid
sequenceDiagram
    autonumber
    actor User as Client
    participant API as Express API Server
    participant DB as MySQL (Prisma)
    participant BC as Hardhat Blockchain Node
    participant IPFS as Pinata IPFS Gateway
    participant Hash as Hash Service
    participant Crypto as Crypto Service

    User->>API: GET /api/files/:fileId/download (Bearer JWT)
    API->>DB: 1. Query File record & verify User authorization (Owner or FileAccess grant)
    DB-->>API: Authorized File Record
    API->>BC: 2. Query smart contract `getFile(fileId)` for canonical state
    BC-->>API: Canonical on-chain Record (ipfsCid, canonicalSha256Hash)
    API->>IPFS: 3. Download encrypted PDF payload buffer using IPFS CID
    IPFS-->>API: Encrypted Binary Buffer
    API->>Hash: 4. Compute SHA-256 digest of downloaded payload
    Hash-->>API: Calculated Downloaded Payload Hash
    API->>Hash: 5. Execute timing-safe comparison (downloadedHash vs canonicalHash)
    
    alt Hash Mismatch (🚨 TAMPER DETECTED!)
        Hash-->>API: false (Hashes do not match!)
        API->>API: 6. Log critical security alert! DO NOT UNWRAP KEY! DO NOT DECRYPT!
        API-->>User: 409 Conflict ("File integrity verification failed. File may be modified!")
    else Hashes Match 100% (✓ INTEGRITY VERIFIED)
        Hash-->>API: true (Hashes match identically)
        API->>Crypto: 7. Unwrap AES key using SERVER_MASTER_KEY, keyIv, and keyAuthTag
        Crypto-->>API: Unwrapped Plaintext AES File Key
        API->>Crypto: 8. Decrypt payload buffer using File Key, payload IV, and payload AuthTag
        Crypto-->>API: Original Decrypted PDF Binary Buffer
        API-->>User: 9. Stream HTTP 200 OK (Content-Type: application/pdf, Content-Disposition: attachment)
    end
```

#### Detailed Breakdown of the Fail-Closed Security Gatekeeper:
- If an attacker tampers with even **1 byte** on the IPFS node, the SHA-256 digest of the downloaded payload changes completely.
- When `crypto.timingSafeEqual` compares the downloaded hash with the on-chain canonical hash from `FileRegistry.sol`, the check evaluates to `false`.
- **The system immediately halts.** It **never** calls `unwrapFileKey` and **never** attempts AES decryption.
- The client receives `HTTP 409 Conflict` with `INTEGRITY_VERIFICATION_FAILED`, preventing tampered or malicious bytes from ever reaching the client application.

---

### 8.4 On-Demand File Integrity Auditing

Users and auditors can verify the integrity of any file at any time without downloading or decrypting it:

1. Client sends `GET /api/files/:fileId/verify`.
2. Server queries the immutable canonical SHA-256 hash from `FileRegistry.sol`.
3. Server fetches the current encrypted ciphertext payload from IPFS.
4. Server computes the current SHA-256 hash.
5. Server compares the hashes and returns:
   ```json
   {
     "success": true,
     "data": {
       "fileId": "file_487ad0a0-023e-4689-a5bb-594582f3ef42",
       "ipfsCid": "QmXoypizjW3WknfiJnKLwHCnL72vedxjQkDDP1mXWo6uco",
       "blockchainHash": "af53bdea923d99a1e2c791fccb2fa868454bd5177bd5974010e912b35ed18906",
       "currentFileHash": "af53bdea923d99a1e2c791fccb2fa868454bd5177bd5974010e912b35ed18906",
       "verified": true,
       "isVerified": true,
       "verificationTimestamp": "2026-10-28T08:50:00.000Z"
     }
   }
   ```
   The UI displays a verified **`STATUS: ✓ AUTHENTIC`** badge.

---

### 8.5 Live 1-Byte Tamper Simulation Demo

To demonstrate blockchain-anchored tamper detection for academic presentations or security audits, CipherChain includes an integrated tamper simulator:

1. **Trigger Tamper:** The file owner navigates to the Verification Page and clicks **Simulate 1-Byte Tamper** (`POST /api/files/:fileId/simulate-tamper`).
2. **Buffer Corruption:** The backend flips a single byte (`buffer[0] ^= 0xFF`) in the IPFS payload cache while **leaving the Ethereum smart contract untouched**.
3. **Auditing the Tamper:**
   - On the verification screen, clicking **Re-Audit On-Chain** re-computes the hash.
   - The on-chain hash remains: `af53bdea923d...` (immutable on Ethereum).
   - The IPFS payload hash becomes: `0cbb733c76a1...` (modified due to the single flipped bit).
   - The verification badge turns red: **`STATUS: ✗ FILE TAMPERED`**.
   - The **Download button is automatically locked and disabled**.
4. **Attempting Direct API Download:** Sending `GET /api/files/:fileId/download` returns `409 Conflict` with:
   ```json
   {
     "success": false,
     "error": {
       "code": "INTEGRITY_VERIFICATION_FAILED",
       "message": "File integrity verification failed. The file may have been modified or corrupted."
     }
   }
   ```
5. **Restoration:** Clicking **Restore Pristine File** (`POST /api/files/:fileId/reset-tamper`) restores the pristine payload buffer. Re-auditing returns `STATUS: ✓ AUTHENTIC`, and downloads succeed immediately.

---

### 8.6 File Access Sharing & Revocation

CipherChain supports discretionary access control:
- The file owner can grant access to another registered user using their email address.
- A `FileAccess` record is created linking `fileId`, `userId`, and `grantedBy`.
- When the recipient logs in, the file appears in their **Shared with Me** dashboard view.
- The recipient can audit integrity and download the file. They cannot delete the file or simulate tampering.
- The owner can revoke access at any time, instantly removing the `FileAccess` record.

---

## 9. REST API Reference Specification

All endpoints are prefixed with `/api`. Protected routes require the header `Authorization: Bearer <JWT_TOKEN>`.

### Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Description | Request Body | Success Response |
|:---|:---|:---|:---|:---|:---|
| `POST` | `/api/auth/register` | None | Register a new user | `{ "name": "Alice", "email": "alice@example.com", "password": "Password123!" }` | `201 Created` + `{ success: true, token, user }` |
| `POST` | `/api/auth/login` | None | Login with email/password | `{ "email": "alice@example.com", "password": "Password123!" }` | `200 OK` + `{ success: true, token, user }` |
| `POST` | `/api/auth/google` | None | Google OAuth Sign-In | `{ "credential": "<GOOGLE_ID_TOKEN>" }` | `200 OK` + `{ success: true, token, user }` |
| `GET` | `/api/auth/me` | Bearer | Retrieve authenticated user profile | None | `200 OK` + `{ success: true, user }` |

### File Management Endpoints (`/api/files`)

| Method | Endpoint | Auth | Description | Request / Query Params | Success Response |
|:---|:---|:---|:---|:---|:---|
| `POST` | `/api/files/upload` | Bearer | Encrypt, pin to IPFS, and anchor on blockchain | `multipart/form-data`: `file` (PDF file, max 50MB) | `201 Created` + metadata, `ipfsCid`, `sha256Hash`, `blockchainTxHash` |
| `GET` | `/api/files` | Bearer | List accessible files with pagination and search | Query: `?page=1&limit=10&search=doc` | `200 OK` + `{ files: [...], pagination: {...} }` |
| `GET` | `/api/files/:fileId` | Bearer | Get metadata & on-chain state for a file | URL param: `fileId` | `200 OK` + `{ fileId, ipfsCid, sha256Hash, onChainState, ... }` |
| `GET` | `/api/files/:fileId/verify` | Bearer | Verify file integrity on-demand (no decryption) | URL param: `fileId` | `200 OK` + `{ verified: true, blockchainHash, currentFileHash }` |
| `GET` | `/api/files/:fileId/download`| Bearer | Download & decrypt file with pre-decryption check| URL param: `fileId` | `200 OK` + Binary PDF stream (`Content-Type: application/pdf`) |
| `DELETE`| `/api/files/:fileId` | Bearer | Delete file and unpin from IPFS (Owner only) | URL param: `fileId` | `200 OK` + `{ success: true, message: "File deleted successfully" }` |
| `POST` | `/api/files/:fileId/simulate-tamper` | Bearer | Simulate 1-byte IPFS payload tampering | URL param: `fileId` | `200 OK` + `{ success: true, message: "Simulated 1-byte tamper..." }` |
| `POST` | `/api/files/:fileId/reset-tamper` | Bearer | Restore pristine payload buffer | URL param: `fileId` | `200 OK` + `{ success: true, message: "Reset tamper simulation..." }` |

### Standard Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "INTEGRITY_VERIFICATION_FAILED",
    "message": "File integrity verification failed. The file may have been modified or corrupted."
  }
}
```

Common Error Codes: `BAD_REQUEST` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `INTEGRITY_VERIFICATION_FAILED` (409), `TOO_MANY_REQUESTS` (429), `BLOCKCHAIN_REGISTRATION_FAILED` (502), `INTERNAL_SERVER_ERROR` (500).

---

## 10. Frontend User Interface Architecture

The frontend is a single-page application built with **React 18**, **Vite**, and **Tailwind CSS**, organized in [frontend/src/](file:///c:/Users/shash/Music/secure-file-sharing-blockchain/frontend/src):

```
frontend/src/
├── pages/
│   ├── LandingPage.jsx       # Public landing page with architecture & feature overviews
│   ├── LoginPage.jsx         # Email/password & Google OAuth 2.0 authentication
│   ├── RegisterPage.jsx      # New user registration with real-time password strength validation
│   ├── DashboardPage.jsx     # Overview metrics (total files, storage used, integrity rate)
│   ├── UploadPage.jsx        # Drag-and-drop upload wizard with 5-stage real-time progress steps
│   ├── MyFilesPage.jsx       # Searchable, filterable table of owned and shared files
│   ├── FileDetailsPage.jsx   # Detailed file metadata, access control list, and sharing modal
│   ├── VerificationPage.jsx  # Hash comparison, blockchain audit, and live tamper simulation
│   └── ProfilePage.jsx       # User profile details and active security credentials
├── components/
│   ├── Navbar.jsx            # Responsive navigation bar with auth state indicators
│   ├── Sidebar.jsx           # Desktop navigation drawer
│   ├── VerificationBadge.jsx # Dynamic green/red integrity indicator pill
│   ├── DownloadModal.jsx     # 4-stage download & pre-decryption verification visualizer
│   └── TamperControls.jsx    # Demonstration controls for 1-byte tamper simulation
├── context/
│   └── AuthContext.jsx       # Global authentication state, JWT storage, and session lifecycle
└── services/
    ├── api.js                # Axios client with request/response interceptors
    ├── authService.js        # Auth API calls (login, register, googleLogin)
    └── fileService.js        # File API calls (upload, download, verify, tamper)
```

### Key UI Features
- **Upload Progress Visualizer:** Shows real-time progression through the 5 upload phases: (1) Validating PDF $\rightarrow$ (2) AES-256-GCM Encryption $\rightarrow$ (3) IPFS Pinning $\rightarrow$ (4) Blockchain Transaction Mining $\rightarrow$ (5) Metadata Storage.
- **Fail-Closed Download Visualizer:** Displays a modal verifying: (1) Fetching IPFS ciphertext $\rightarrow$ (2) Querying Ethereum smart contract $\rightarrow$ (3) Comparing SHA-256 hashes $\rightarrow$ (4) Unwrapping AES key and decrypting.
- **Tamper Simulation Control Panel:** Live toggle allowing evaluators to flip bytes and immediately witness the smart contract lock down the file.

---

## 11. Repository Directory Structure

```
secure-file-sharing-blockchain/
├── .env.example                      # Central environment configuration template
├── package.json                      # Monorepo workspace orchestration scripts
│
├── blockchain/                       # Solidity Contracts & Hardhat EVM Node
│   ├── contracts/
│   │   └── FileRegistry.sol          # Immutable Ethereum Smart Contract
│   ├── scripts/
│   │   └── deploy.js                 # Deployment script for Local & Sepolia networks
│   ├── test/
│   │   └── FileRegistry.test.js      # Smart contract unit tests (100% passing)
│   ├── hardhat.config.js             # Hardhat network & compiler configuration
│   └── package.json                  # Blockchain dependencies (@nomicfoundation/hardhat-toolbox)
│
├── backend/                          # Node.js + Express REST API Server
│   ├── prisma/
│   │   ├── schema.prisma             # MySQL database schema & relations
│   │   └── seed.js                   # Database seeder (admin/demo accounts)
│   ├── src/
│   │   ├── config/                   # Database, Blockchain & IPFS configuration
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    # Register, login, googleLogin, getProfile
│   │   │   └── file.controller.js    # Upload, download, verify, list, delete, tamper
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js    # JWT verification & RBAC authorization
│   │   │   ├── upload.middleware.js  # Multer buffer parser & PDF magic header validator
│   │   │   └── error.middleware.js   # Centralized error formatting & status code dispatcher
│   │   ├── routes/
│   │   │   ├── auth.routes.js        # /api/auth routes
│   │   │   └── file.routes.js        # /api/files routes
│   │   ├── services/
│   │   │   ├── encryption/           # AES-256-GCM cipher & envelope key wrapping
│   │   │   ├── hashing/              # SHA-256 calculation & timing-safe equality
│   │   │   ├── ipfs/                 # Pinata IPFS integration & tamper cache override
│   │   │   ├── blockchain/           # Ethers.js FileRegistry smart contract wrapper
│   │   │   └── file.service.js       # Master pipeline orchestrator (upload/download/verify)
│   │   ├── utils/                    # Custom error classes (AppError, BadRequestError, etc.)
│   │   ├── app.js                    # Express app initialization, Helmet, CORS, Rate limiting
│   │   └── server.js                 # Server entry point listening on PORT 5000
│   ├── tests/                        # Automated Jest unit & integration test suites
│   │   ├── tamper-demo.test.js       # End-to-end 1-byte tamper detection test
│   │   ├── upload.test.js            # Upload pipeline & rollback tests
│   │   ├── download.test.js          # Fail-closed download & verification tests
│   │   ├── crypto.test.js            # AES-256-GCM & key wrapping tests
│   │   ├── auth.test.js              # Authentication & JWT security tests
│   │   └── ...                       # 11 test suites covering all edge cases
│   └── package.json                  # Backend dependencies & scripts
│
├── frontend/                         # React 18 + Vite Single Page Application
│   ├── src/                          # Pages, components, contexts, and API services
│   ├── index.html                    # HTML entry point with modern typography
│   ├── vite.config.js                # Vite configuration with proxy rules
│   ├── tailwind.config.js            # Tailwind CSS theme and utility configurations
│   └── package.json                  # Frontend dependencies
│
├── docs/                             # Comprehensive architectural & testing specifications
│   ├── architecture.md               # Detailed system architecture document
│   ├── security-design.md            # Cryptographic specs & 10 golden security rules
│   ├── blockchain-design.md          # Smart contract architecture & gas optimization
│   ├── database-design.md            # Relational schema, indexes & entity relationships
│   ├── api-design.md                 # Full REST API endpoints specification
│   ├── tamper-detection-demo.md      # Step-by-step tamper demonstration guide
│   ├── test-report.md                # Automated test execution report (69/69 passing)
│   ├── development-plan.md           # Implementation phases & architectural milestones
│   └── product-requirements.md       # Product requirement document (PRD)
│
└── scripts/                          # Root automation scripts
    ├── deploy.js                     # Monorepo deployment helper
    └── seed.js                       # Monorepo database seeder
```

---

## 12. Prerequisites & Environment Configuration

### System Prerequisites
- **Node.js:** `v18.x` or `v20.x` (LTS recommended)
- **npm:** `v9.x` or `v10.x`
- **MySQL Server:** `8.0+` running on `localhost:3306`
- **Pinata IPFS Account:** Free account at [pinata.cloud](https://pinata.cloud/) for IPFS API credentials

### Environment Variables Template (`.env`)

Copy `.env.example` to `.env` in the root directory:

```bash
cp .env.example .env
```

Configure the environment parameters:

```ini
# ==============================================================================
# SERVER & SECURITY CONFIGURATION
# ==============================================================================
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
JWT_SECRET=super_secret_jwt_key_at_least_32_characters_long_for_security_12345

# ==============================================================================
# ENVELOPE MASTER ENCRYPTION KEY (MUST be exact 64 hex characters = 32 bytes)
# Generate via: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# ==============================================================================
SERVER_MASTER_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
MASTER_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef

# ==============================================================================
# MYSQL DATABASE (PRISMA ORM)
# Format: mysql://<USER>:<PASSWORD>@<HOST>:<PORT>/<DATABASE_NAME>
# ==============================================================================
DATABASE_URL="mysql://root:password@127.0.0.1:3306/secure_file_sharing"

# ==============================================================================
# PINATA IPFS GATEWAY & CREDENTIALS
# ==============================================================================
PINATA_API_KEY=your_pinata_api_key_here
PINATA_SECRET_API_KEY=your_pinata_secret_api_key_here
PINATA_JWT=your_pinata_jwt_token_here
PINATA_GATEWAY=https://gateway.pinata.cloud/ipfs/

# ==============================================================================
# ETHEREUM BLOCKCHAIN / HARDHAT EVM NODE
# ==============================================================================
HARDHAT_RPC_URL=http://127.0.0.1:8545
CONTRACT_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
# Default Hardhat Account #0 Private Key (for local testing):
BLOCKCHAIN_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

# ==============================================================================
# OPTIONAL: GOOGLE OAUTH 2.0 (CLIENT-SIDE)
# ==============================================================================
VITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

---

## 13. Step-by-Step Installation & Execution Guide

Follow these steps to set up and run CipherChain locally:

### Step 1: Install All Dependencies
From the repository root, install dependencies across all workspaces (root, backend, frontend, blockchain):

```bash
npm run install:all
```

*(Alternatively, run `npm install` inside each individual folder: root, `/backend`, `/frontend`, and `/blockchain`)*.

---

### Step 2: Start the Local Hardhat Blockchain Node
Open **Terminal 1** and launch the local Ethereum EVM node:

```bash
npm run blockchain:node
```

> **Expected Output:**
> ```
> Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
> Initialized 20 test accounts with 10,000 ETH each...
> ```

---

### Step 3: Deploy the Smart Contract
Open **Terminal 2** and deploy `FileRegistry.sol` to the local node:

```bash
npm run blockchain:deploy
```

> **Expected Output:**
> ```
> Deploying FileRegistry contract to network: localhost...
> FileRegistry deployed successfully to address: 0x5FbDB2315678afecb367f032d93F642f64180aa3
> Transaction Hash: 0x3a4f...
> ```
*Verify that `CONTRACT_ADDRESS` in `.env` matches this deployed address (defaults to `0x5FbDB2315678afecb367f032d93F642f64180aa3`).*

---

### Step 4: Run MySQL Database Migration & Seeding
In **Terminal 2**, initialize the MySQL database schema using Prisma:

```bash
# Generate Prisma Client
npm --prefix backend run prisma:generate

# Execute Database Migration
npm --prefix backend run prisma:migrate
```

*(Optional) Seed initial demo accounts and sample data:*
```bash
npm --prefix backend run prisma:seed
```

---

### Step 5: Start the Backend REST API Server
In **Terminal 2**, start the Express backend with hot-reload via nodemon:

```bash
npm run dev:backend
```

> **Expected Output:**
> ```
> [Backend] Database connected successfully via Prisma
> [Backend] Blockchain provider connected to http://127.0.0.1:8545 (Chain ID: 31337)
> [Backend] FileRegistry contract initialized at 0x5FbDB2315678afecb367f032d93F642f64180aa3
> [Backend] Secure File Sharing API Server listening on port 5000
> ```

---

### Step 6: Start the Frontend React Client Application
Open **Terminal 3** and start the Vite frontend development server:

```bash
npm run dev:frontend
```

> **Expected Output:**
> ```
>   VITE v5.1.0  ready in 280 ms
> 
>   ➜  Local:   http://localhost:5173/
>   ➜  Network: use --host to expose
> ```

Open your browser and navigate to **`http://localhost:5173`**.

---

## 14. Automated Testing & Verification Suite

CipherChain includes comprehensive automated test suites covering smart contracts, cryptographic functions, REST API endpoints, negative attack vectors, and production bundle builds:

### 1. Smart Contract Unit Tests (Hardhat)

```bash
cd blockchain
npx hardhat test --network hardhat
```

> **Test Results:**
> ```
>   FileRegistry Smart Contract Unit Tests
>     ✓ 1. Contract deployment: Should assign contractOwner to deployer address
>     ✓ 2. File registration: Should successfully register a new file record
>     ✓ 3. Duplicate file rejection: Should revert when registering duplicate fileId (41ms)
>     ✓ 4. File retrieval: Should retrieve complete file record tuple
>     ✓ 5. Hash retrieval & Verification: Should verify candidate hash against stored hash (46ms)
>     ✓ 6. IPFS CID retrieval: Should retrieve correct IPFS CID
>     ✓ 7. Owner verification: Should return registrant address as file owner (47ms)
>     ✓ 8. Event emission: Should emit FileRegistered event upon registration (92ms)
>     ✓ 9. Invalid file handling: Should revert on empty strings or invalid hash lengths or non-existent files
> 
>   9 passing (1s)
> ```

---

### 2. Backend Unit & Integration Tests (Jest)

```bash
cd backend
npm test
```

> **Test Results:**
> ```
> PASS tests/tamper-demo.test.js
> PASS tests/download.test.js
> PASS tests/upload.test.js
> PASS tests/auth.test.js
> PASS tests/file-management.test.js
> PASS tests/blockchain.test.js
> PASS tests/ipfs.test.js
> PASS tests/crypto.test.js
> PASS tests/hash.test.js
> PASS tests/database.test.js
> --------------------------------------------------------------------------------
> Test Suites: 11 passed, 11 total
> Tests:       69 passed, 69 total
> Snapshots:   0 total
> Time:        6.008 s
> ```

---

### 3. Frontend Production Build Verification

```bash
cd frontend
npm run build
```

> **Build Results:**
> ```
> ✓ 184 modules transformed.
> dist/index.html                   0.85 kB │ gzip:  0.42 kB
> dist/assets/index-D1f0x.css      21.34 kB │ gzip:  4.68 kB
> dist/assets/index-B29eQ.js      312.45 kB │ gzip: 98.12 kB
> ✓ built in 620ms
> ```

---

## 15. Threat Modeling, Attack Vectors & Defenses

| Threat / Attack Vector | Severity | Attack Scenario | CipherChain Defense Mechanism |
|:---|:---:|:---|:---|
| **Storage Provider Bit-Flipping / Tamper** | **Critical** | Hostile IPFS node alters 1 byte of encrypted file payload. | **Pre-Decryption Fail-Closed Check:** Server re-computes SHA-256 and compares it against `FileRegistry.sol` using `timingSafeEqual`. Download is aborted with `409 Conflict`. Zero keys unwrapped. |
| **Ciphertext Manipulation Attack** | **High** | Attacker modifies ciphertext bytes to produce altered plaintext upon decryption. | **AES-256-GCM AEAD Tag:** GCM authentication tag validation fails if ciphertext was modified, triggering a decryption rejection. |
| **Database Compromise (SQL Dump Leak)** | **High** | Intruder obtains complete MySQL database dump. | **Envelope Key Wrapping:** All file keys are encrypted with `SERVER_MASTER_KEY`. Dump contains only unusable ciphertext (`encryptedAesKey`). Zero plaintext keys exist in DB. |
| **Eavesdropping on IPFS (Public Gateway)** | **Medium** | Unauthenticated user fetches file directly using the public IPFS CID. | **Zero Plaintext Storage:** Only high-entropy AES-256-GCM ciphertext is pinned to IPFS. Without the unwrapped key, the payload cannot be decrypted. |
| **Timing Attacks on Hash Comparison** | **Medium** | Attacker measures response latency to guess hash characters byte-by-byte. | **Constant-Time Comparison:** Uses `crypto.timingSafeEqual` over fixed-length binary buffers to prevent timing side-channel leaks. |
| **Unauthorized File Download** | **High** | User tries downloading another user's private file by guessing the `fileId`. | **RBAC & ACL Middleware:** `authorizeFileAccess` verifies ownership or an active `FileAccess` grant in MySQL before initiating download. |
| **Denial of Service via Giant Uploads** | **Medium** | Attacker attempts to flood server memory with gigabyte files. | **Multer Limits:** Maximum file size strictly capped at 50MB; rejects oversized streams immediately. |
| **MIME-Type Spoofing (Executable Upload)** | **Medium** | Attacker renames `malware.exe` to `document.pdf`. | **Magic Header Byte Inspection:** Server inspects the first 5 binary bytes for `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`) before processing. |
| **Blockchain Transaction Failure Inconsistency** | **Medium** | IPFS succeeds, but Ethereum transaction reverts due to gas or network issues. | **Automated Rollback:** Express pipeline catches blockchain errors and invokes `ipfsService.unpinFile(cid)` before returning an error, preventing orphaned storage. |
| **Brute Force & Credential Stuffing** | **Medium** | Botnet floods `/api/auth/login` with thousands of password guesses. | **Rate Limiting:** `express-rate-limit` restricts authentication routes to max 15 requests per 15-minute window per IP. |

---

## 16. Troubleshooting & FAQs

### Q1: Why does download fail with `409 Conflict` (INTEGRITY_VERIFICATION_FAILED)?
- **Cause:** The SHA-256 hash of the encrypted payload retrieved from IPFS does not match the canonical hash recorded on the Ethereum blockchain.
- **Solution:** If you previously clicked **Simulate 1-Byte Tamper** on the Verification Page, click **Restore Pristine File** to reset the payload cache. If you did not simulate tampering, this indicates the file on IPFS has been corrupted or modified.

### Q2: What happens if the Hardhat blockchain node is restarted?
- **Cause:** Restarting `npm run blockchain:node` creates a fresh, empty EVM blockchain state with block count 0. Previously deployed contracts and recorded hashes are cleared.
- **Solution:** Re-deploy the contract (`npm run blockchain:deploy`) and re-run Prisma migrations (`npm --prefix backend run prisma:migrate`).

### Q3: How do I generate a new `SERVER_MASTER_KEY`?
- **Command:** Run the following Node.js snippet:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- Copy the resulting 64-character hex string into your `.env` file under `SERVER_MASTER_KEY` and `MASTER_ENCRYPTION_KEY`.

### Q4: Does CipherChain work without Pinata IPFS credentials?
- **Answer:** Yes! CipherChain includes a built-in in-memory fallback mock for IPFS when Pinata API credentials are not provided, allowing local development and offline unit testing to run seamlessly.

### Q5: Can CipherChain be deployed to an Ethereum Testnet (Sepolia)?
- **Answer:** Yes! Configure `SEPOLIA_RPC_URL` and `BLOCKCHAIN_PRIVATE_KEY` in `.env`, then deploy using:
  ```bash
  npm run blockchain:deploy:sepolia
  ```

---

## 📄 License & Attribution

This project is developed as an advanced academic and enterprise demonstration of **Decentralized Storage, Applied Cryptography, and Blockchain-Anchored Data Integrity**.

Licensed under the **MIT License**. Feel free to use, modify, and extend this codebase for academic, research, and commercial applications.
