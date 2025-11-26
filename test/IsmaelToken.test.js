const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("IsmaelToken", function () {
  let ismaelToken;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    // Récupère les comptes de test
    [owner, addr1, addr2] = await ethers.getSigners();

    // Déploie le contrat
    const IsmaelToken = await ethers.getContractFactory("IsmaelToken");
    ismaelToken = await IsmaelToken.deploy(owner.address);
    await ismaelToken.waitForDeployment();
  });

  describe("Déploiement", function () {
    it("Devrait avoir le bon nom et symbole", async function () {
      expect(await ismaelToken.name()).to.equal("Ismael Token");
      expect(await ismaelToken.symbol()).to.equal("ISM");
    });

    it("Devrait mint 100,000 tokens au owner", async function () {
      const ownerBalance = await ismaelToken.balanceOf(owner.address);
      expect(ethers.formatEther(ownerBalance)).to.equal("100000.0");
    });

    it("Devrait définir le owner correct", async function () {
      expect(await ismaelToken.owner()).to.equal(owner.address);
    });
  });

  describe("Transferts", function () {
    it("Devrait transférer des tokens entre comptes", async function () {
      // Transfère 50 tokens du owner à addr1
      await ismaelToken.transfer(addr1.address, ethers.parseEther("50"));
      const addr1Balance = await ismaelToken.balanceOf(addr1.address);
      expect(ethers.formatEther(addr1Balance)).to.equal("50.0");

      // Transfère 50 tokens de addr1 à addr2
      await ismaelToken.connect(addr1).transfer(addr2.address, ethers.parseEther("50"));
      const addr2Balance = await ismaelToken.balanceOf(addr2.address);
      expect(ethers.formatEther(addr2Balance)).to.equal("50.0");
    });

    it("Devrait échouer si le solde est insuffisant", async function () {
      const initialOwnerBalance = await ismaelToken.balanceOf(owner.address);
      
      await expect(
        ismaelToken.connect(addr1).transfer(owner.address, ethers.parseEther("1"))
      ).to.be.reverted;

      expect(await ismaelToken.balanceOf(owner.address)).to.equal(initialOwnerBalance);
    });
  });

  describe("Minting", function () {
    it("Devrait permettre au owner de mint des tokens", async function () {
      await ismaelToken.mint(addr1.address, ethers.parseEther("1000"));
      expect(ethers.formatEther(await ismaelToken.balanceOf(addr1.address))).to.equal("1000.0");
    });

    it("Ne devrait pas permettre aux non-owners de mint", async function () {
      await expect(
        ismaelToken.connect(addr1).mint(addr2.address, ethers.parseEther("1000"))
      ).to.be.reverted;
    });

    it("Ne devrait pas dépasser le MAX_SUPPLY", async function () {
      await expect(
        ismaelToken.mint(addr1.address, ethers.parseEther("1000000"))
      ).to.be.revertedWith("Max supply exceeded");
    });
  });

  describe("Burning", function () {
    it("Devrait permettre de burn des tokens", async function () {
      const initialBalance = await ismaelToken.balanceOf(owner.address);
      await ismaelToken.burn(ethers.parseEther("100"));
      const newBalance = await ismaelToken.balanceOf(owner.address);
      
      expect(ethers.formatEther(initialBalance - newBalance)).to.equal("100.0");
    });
  });

  describe("Pause", function () {
    it("Devrait mettre en pause et bloquer les transferts", async function () {
      await ismaelToken.pause();
      
      await expect(
        ismaelToken.transfer(addr1.address, ethers.parseEther("100"))
      ).to.be.reverted;
    });

    it("Devrait reprendre les transferts après unpause", async function () {
      await ismaelToken.pause();
      await ismaelToken.unpause();
      
      await ismaelToken.transfer(addr1.address, ethers.parseEther("100"));
      expect(ethers.formatEther(await ismaelToken.balanceOf(addr1.address))).to.equal("100.0");
    });
  });
});
