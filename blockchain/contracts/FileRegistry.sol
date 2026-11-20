// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title FileRegistry
 * @notice Immutable blockchain registry for secure PDF file sharing metadata, SHA-256 integrity hashes,
 *         and enveloped (wrapped) AES encryption keys.
 * @dev Stores tamper-resistant metadata required for file existence, integrity verification,
 *      and protected AES-256 encryption keys on-chain.
 *      Raw (unencrypted) AES keys, master keys, and plain PDF contents MUST NEVER be stored on-chain.
 */
contract FileRegistry {
    address public contractOwner;

    struct FileRecord {
        string fileId;
        string ipfsCid;
        string sha256Hash;
        string encryptedAesKey; // Envelope-wrapped AES key hex
        string keyIv;           // Key wrapping IV hex (12 bytes / 24 hex)
        string keyAuthTag;      // Key wrapping Auth Tag hex (16 bytes / 32 hex)
        string fileIv;          // File payload IV hex (12 bytes / 24 hex)
        string fileAuthTag;     // File payload Auth Tag hex (16 bytes / 32 hex)
        address owner;
        uint256 timestamp;
        bool exists;
    }

    // Mapping from public fileId to FileRecord
    mapping(string => FileRecord) private files;
    
    // Array of registered fileIds for iteration
    string[] private fileIds;

    // Events
    event FileRegistered(
        string indexed fileId,
        string ipfsCid,
        string sha256Hash,
        string encryptedAesKey,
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

    /**
     * @notice Registers file metadata, SHA-256 checksum, and enveloped AES key parameters on-chain.
     * @param _fileId Unique identifier of the file.
     * @param _ipfsCid IPFS Content Identifier pointer.
     * @param _sha256Hash Cryptographic SHA-256 digest of the encrypted payload (64 hex chars).
     * @param _encryptedAesKey Wrapped AES-256 key hex string.
     * @param _keyIv Key wrapping IV hex string.
     * @param _keyAuthTag Key wrapping Auth Tag hex string.
     * @param _fileIv File encryption IV hex string.
     * @param _fileAuthTag File encryption Auth Tag hex string.
     */
    function registerFile(
        string memory _fileId,
        string memory _ipfsCid,
        string memory _sha256Hash,
        string memory _encryptedAesKey,
        string memory _keyIv,
        string memory _keyAuthTag,
        string memory _fileIv,
        string memory _fileAuthTag
    ) public {
        require(bytes(_fileId).length > 0, "FileRegistry: fileId cannot be empty");
        require(bytes(_ipfsCid).length > 0, "FileRegistry: ipfsCid cannot be empty");
        require(bytes(_sha256Hash).length == 64, "FileRegistry: Invalid SHA-256 length, expected 64 hex characters");
        require(!files[_fileId].exists, "FileRegistry: Duplicate file registration prohibited");

        FileRecord memory newRecord = FileRecord({
            fileId: _fileId,
            ipfsCid: _ipfsCid,
            sha256Hash: _sha256Hash,
            encryptedAesKey: _encryptedAesKey,
            keyIv: _keyIv,
            keyAuthTag: _keyAuthTag,
            fileIv: _fileIv,
            fileAuthTag: _fileAuthTag,
            owner: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });

        files[_fileId] = newRecord;
        fileIds.push(_fileId);

        emit FileRegistered(_fileId, _ipfsCid, _sha256Hash, _encryptedAesKey, msg.sender, block.timestamp);
    }

    /**
     * @notice Overload for backwards compatibility (registers with empty key data).
     */
    function registerFile(
        string memory _fileId,
        string memory _ipfsCid,
        string memory _sha256Hash
    ) external {
        registerFile(_fileId, _ipfsCid, _sha256Hash, "", "", "", "", "");
    }

    /**
     * @notice Retrieves stored on-chain record for a file including enveloped AES key parameters.
     * @param _fileId Unique identifier of the file.
     */
    function getFile(string memory _fileId)
        external
        view
        returns (
            string memory ipfsCid,
            string memory sha256Hash,
            string memory encryptedAesKey,
            string memory keyIv,
            string memory keyAuthTag,
            string memory fileIv,
            string memory fileAuthTag,
            address owner,
            uint256 timestamp,
            bool exists
        )
    {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        FileRecord memory record = files[_fileId];
        return (
            record.ipfsCid,
            record.sha256Hash,
            record.encryptedAesKey,
            record.keyIv,
            record.keyAuthTag,
            record.fileIv,
            record.fileAuthTag,
            record.owner,
            record.timestamp,
            record.exists
        );
    }

    /**
     * @notice Retrieves enveloped AES key package for an authorized query.
     */
    function getFileKeyData(string memory _fileId)
        external
        view
        returns (
            string memory encryptedAesKey,
            string memory keyIv,
            string memory keyAuthTag,
            string memory fileIv,
            string memory fileAuthTag
        )
    {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        FileRecord memory record = files[_fileId];
        return (
            record.encryptedAesKey,
            record.keyIv,
            record.keyAuthTag,
            record.fileIv,
            record.fileAuthTag
        );
    }

    /**
     * @notice Verifies whether a candidate SHA-256 hash matches the stored on-chain canonical hash.
     * @param _fileId Unique identifier of the file.
     * @param _candidateHash Hash computed from retrieved file payload.
     * @return isMatch True if candidate hash matches canonical hash.
     * @return canonicalHash The original immutable hash stored on-chain.
     */
    function verifyFile(string memory _fileId, string memory _candidateHash)
        external
        view
        returns (bool isMatch, string memory canonicalHash)
    {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        string memory storedHash = files[_fileId].sha256Hash;
        bool isValid = (keccak256(abi.encodePacked(storedHash)) == keccak256(abi.encodePacked(_candidateHash)));
        return (isValid, storedHash);
    }

    /**
     * @notice Helper getter for SHA-256 checksum only.
     */
    function getFileHash(string memory _fileId) external view returns (string memory) {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        return files[_fileId].sha256Hash;
    }

    /**
     * @notice Helper getter for IPFS CID only.
     */
    function getIpfsCid(string memory _fileId) external view returns (string memory) {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        return files[_fileId].ipfsCid;
    }

    /**
     * @notice Helper getter for document owner address.
     */
    function getFileOwner(string memory _fileId) external view returns (address) {
        require(files[_fileId].exists, "FileRegistry: File record does not exist");
        return files[_fileId].owner;
    }

    /**
     * @notice Returns total number of registered files on-chain.
     */
    function getFileCount() external view returns (uint256) {
        return fileIds.length;
    }
}
