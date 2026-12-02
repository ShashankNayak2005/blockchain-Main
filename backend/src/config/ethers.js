const { ethers } = require("ethers");
const path = require("path");
const fs = require("fs");

const LEGACY_V1_CONTRACT_ADDRESS = "0x2Ac72c0435e2867F38DA308821f03c4d65154Cd4";

/**
 * Initializes and exports Ethers.js provider, wallet, and contract instance configuration.
 */
function getBlockchainConfig() {
  const rpcUrl =
    process.env.BLOCKCHAIN_RPC_URL ||
    process.env.SEPOLIA_RPC_URL ||
    process.env.HARDHAT_RPC_URL ||
    "http://127.0.0.1:8545";
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  // Default pre-funded Hardhat Account #0 private key
  const privateKey =
    process.env.BLOCKCHAIN_PRIVATE_KEY ||
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

  // Ensure private key starts with 0x
  const formattedPrivateKey = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  const wallet = new ethers.Wallet(formattedPrivateKey, provider);

  // Resolve contract address (auto-upgrade from local placeholder or superseded V1 contract if V2 artifact exists)
  let contractAddress = process.env.CONTRACT_ADDRESS;
  const deploymentJsonPath = path.resolve(__dirname, "./contract-deployment.json");
  const isSupersededV1 =
    contractAddress &&
    contractAddress.trim().toLowerCase() === LEGACY_V1_CONTRACT_ADDRESS.toLowerCase();

  if ((!contractAddress || contractAddress.startsWith("0x5FbDB") || isSupersededV1) && fs.existsSync(deploymentJsonPath)) {
    try {
      const deployData = JSON.parse(fs.readFileSync(deploymentJsonPath, "utf-8"));
      if (deployData.address) {
        contractAddress = deployData.address;
      }
    } catch (e) {
      // Ignore read errors
    }
  }

  const legacyContractAddress = (
    process.env.LEGACY_CONTRACT_ADDRESS || LEGACY_V1_CONTRACT_ADDRESS
  ).trim();

  // Resolve contract ABI
  let abi = [];
  const abiJsonPath = path.resolve(__dirname, "./FileRegistryABI.json");
  if (fs.existsSync(abiJsonPath)) {
    try {
      abi = JSON.parse(fs.readFileSync(abiJsonPath, "utf-8"));
    } catch (e) {
      // Ignore read errors
    }
  }

  return {
    provider,
    wallet,
    contractAddress,
    legacyContractAddress,
    abi,
    rpcUrl
  };
}

module.exports = {
  getBlockchainConfig
};
