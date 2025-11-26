// scripts/deploy.js
const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Démarrage du déploiement d'IsmaelToken...\n");

  const [deployer] = await ethers.getSigners();
  
  console.log("📍 Déploiement avec le compte:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("💰 Solde du compte:", ethers.formatEther(balance), "ETH\n");

  console.log("⏳ Déploiement du contrat en cours...");
  const IsmaelToken = await ethers.getContractFactory("IsmaelToken");
  const token = await IsmaelToken.deploy(deployer.address); // ✅ IMPORTANT
  
  await token.waitForDeployment();

  const tokenAddress = await token.getAddress();

  console.log("✅ IsmaelToken déployé à l'adresse:", tokenAddress);

  console.log("\n📊 Informations du token:");
  console.log("   Nom:", await token.name());
  console.log("   Symbole:", await token.symbol());
  console.log("   Décimales:", await token.decimals());
  console.log("   Propriétaire:", await token.owner());
  console.log("   Supply totale:", ethers.formatEther(await token.totalSupply()), "tokens");

  console.log("\n✨ Déploiement terminé avec succès!");
}

main().catch((error) => {
  console.error("❌ Erreur:", error);
  process.exit(1);
});
