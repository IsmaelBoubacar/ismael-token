require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

// Fonction pour valider la clé privée
function getAccounts() {
  const privateKey = process.env.PRIVATE_KEY;
  
  // Si pas de clé ou clé invalide, retourner tableau vide
  if (!privateKey || privateKey.length !== 64) {
    return [];
  }
  
  return [privateKey];
}

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  
  networks: {
    hardhat: {
      chainId: 31337
    },
    
    localhost: {
      url: "http://127.0.0.1:8545"
    },
    
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org",
      accounts: getAccounts(),
      chainId: 11155111
    },
    
    amoy: {
      url: process.env.AMOY_RPC_URL || "https://rpc-amoy.polygon.technology",
      accounts: getAccounts(),
      chainId: 80002
    },
    
    bscTestnet: {
      url: process.env.BSC_TESTNET_RPC_URL || "https://data-seed-prebsc-1-s1.binance.org:8545",
      accounts: getAccounts(),
      chainId: 97
    }
  },
  
  etherscan: {
    apiKey: {
      sepolia: process.env.ETHERSCAN_API_KEY || "",
      polygonAmoy: process.env.POLYGONSCAN_API_KEY || "",
      bscTestnet: process.env.BSCSCAN_API_KEY || ""
    }
  },
  
  gasReporter: {
    enabled: process.env.REPORT_GAS === "true",
    currency: "USD"
  }
};
