import React, { useEffect, useState } from "react";
import { ethers } from "ethers";

function App() {
  const [balance, setBalance] = useState(null);
  const [account, setAccount] = useState(null);
  const [tokenName, setTokenName] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [network, setNetwork] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  
  // États pour le formulaire de transfert
  const [recipientAddress, setRecipientAddress] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferError, setTransferError] = useState(null);
  const [transferSuccess, setTransferSuccess] = useState(null);
  const [txHash, setTxHash] = useState(null);
  const [copiedAddress, setCopiedAddress] = useState(null);

  // États pour vérifier le solde d'une autre adresse
  const [checkAddress, setCheckAddress] = useState("");
  const [checkBalance, setCheckBalance] = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);

  // États pour les fonctions d'admin
  const [mintAmount, setMintAmount] = useState("");
  const [mintTo, setMintTo] = useState("");
  const [mintLoading, setMintLoading] = useState(false);
  const [adminError, setAdminError] = useState(null);
  const [adminSuccess, setAdminSuccess] = useState(null);
  const [maxSupply, setMaxSupply] = useState(null);
  const [owner, setOwner] = useState(null);

  const TOKEN_ADDRESS = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";
  const TOKEN_ABI = [
    "function balanceOf(address) view returns (uint256)",
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
    "function transfer(address to, uint256 amount) returns (bool)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function mint(address to, uint256 amount)",
    "function burn(uint256 amount)",
    "function pause()",
    "function unpause()",
    "function owner() view returns (address)",
    "function totalSupply() view returns (uint256)"
  ];

  function copyToClipboard(text, type) {
    navigator.clipboard.writeText(text);
    setCopiedAddress(type);
    setTimeout(() => setCopiedAddress(null), 2000);
  }

  async function switchToHardhat() {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x7a69" }]
      });
    } catch (err) {
      if (err.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0x7a69",
            chainName: "Hardhat Local",
            rpcUrls: ["http://127.0.0.1:8545"],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }
          }]
        });
      } else {
        throw err;
      }
    }
  }

  async function fetchTokenData(provider, signer, userAddress) {
    try {
      setError(null);
      setLoading(true);

      const network = await provider.getNetwork();
      const networkName = network.chainId === 31337n ? "Hardhat Local" : network.name;
      setNetwork(networkName);

      const code = await provider.getCode(TOKEN_ADDRESS);
      if (code === "0x") {
        setError("Aucun contrat trouvé à cette adresse. Vérifiez le réseau.");
        setBalance("0");
        return;
      }

      const tokenContract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);

      const [balanceRaw, name, symbol, ownerAddr, totalSupply] = await Promise.all([
        tokenContract.balanceOf(userAddress),
        tokenContract.name(),
        tokenContract.symbol(),
        tokenContract.owner(),
        tokenContract.totalSupply()
      ]);

      setTokenName(name);
      setTokenSymbol(symbol);
      setBalance(ethers.formatUnits(balanceRaw, 18));
      setOwner(ownerAddr);
      setMaxSupply(ethers.formatUnits(totalSupply, 18));
      setIsOwner(ownerAddr.toLowerCase() === userAddress.toLowerCase());
    } catch (err) {
      console.error("Erreur:", err);
      setError(err.message || "Erreur lors de la récupération des données");
      setBalance("0");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    async function init() {
      if (!window.ethereum) {
        setError("MetaMask n'est pas installé");
        setLoading(false);
        return;
      }

      try {
        await switchToHardhat();

        const prov = new ethers.BrowserProvider(window.ethereum);
        await prov.send("eth_requestAccounts", []);
        const sig = await prov.getSigner();
        const userAddress = await sig.getAddress();
        
        setProvider(prov);
        setSigner(sig);
        setAccount(userAddress);

        await fetchTokenData(prov, sig, userAddress);

        window.ethereum.on("accountsChanged", async (accounts) => {
          if (accounts.length === 0) {
            setAccount(null);
            setBalance(null);
          } else {
            const newSigner = await prov.getSigner();
            setSigner(newSigner);
            setAccount(accounts[0]);
            await fetchTokenData(prov, newSigner, accounts[0]);
          }
        });

        window.ethereum.on("chainChanged", () => {
          window.location.reload();
        });
      } catch (err) {
        console.error("Erreur lors de l'initialisation:", err);
        setError("Erreur de connexion à MetaMask");
        setLoading(false);
      }
    }

    init();

    return () => {
      if (window.ethereum) {
        window.ethereum.removeAllListeners("accountsChanged");
        window.ethereum.removeAllListeners("chainChanged");
      }
    };
  }, []);

  async function handleTransfer() {
    setTransferError(null);
    setTransferSuccess(null);
    setTxHash(null);

    if (!recipientAddress.trim()) {
      setTransferError("Veuillez entrer une adresse destinataire");
      return;
    }

    if (!transferAmount || parseFloat(transferAmount) <= 0) {
      setTransferError("Veuillez entrer un montant valide");
      return;
    }

    if (!ethers.isAddress(recipientAddress)) {
      setTransferError("Adresse destinataire invalide");
      return;
    }

    if (recipientAddress.toLowerCase() === account.toLowerCase()) {
      setTransferError("Vous ne pouvez pas envoyer des tokens à vous-même");
      return;
    }

    const amount = parseFloat(transferAmount);
    const currentBalance = parseFloat(balance);
    if (amount > currentBalance) {
      setTransferError(`Solde insuffisant. Vous avez ${currentBalance} ${tokenSymbol}`);
      return;
    }

    try {
      setTransferLoading(true);

      const tokenContract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);
      const amountInWei = ethers.parseUnits(transferAmount, 18);

      const tx = await tokenContract.transfer(recipientAddress, amountInWei);
      setTxHash(tx.hash);

      const receipt = await tx.wait();

      setTransferSuccess(`✅ ${transferAmount} ${tokenSymbol} envoyés avec succès à ${recipientAddress.slice(0, 6)}...${recipientAddress.slice(-4)}`);
      
      // Ajouter à l'historique
      const newTx = {
        hash: tx.hash,
        to: recipientAddress,
        amount: transferAmount,
        timestamp: new Date().toLocaleTimeString(),
        type: "envoi"
      };
      setTransactions([newTx, ...transactions]);

      setRecipientAddress("");
      setTransferAmount("");

      await fetchTokenData(provider, signer, account);
    } catch (err) {
      console.error("Erreur lors du transfert:", err);
      if (err.code === "ACTION_REJECTED") {
        setTransferError("Transaction rejetée par l'utilisateur");
      } else {
        setTransferError(err.message || "Erreur lors du transfert");
      }
    } finally {
      setTransferLoading(false);
    }
  }

  async function handleCheckBalance() {
    setCheckBalance(null);
    setAdminError(null);

    if (!checkAddress.trim()) {
      setAdminError("Veuillez entrer une adresse");
      return;
    }

    if (!ethers.isAddress(checkAddress)) {
      setAdminError("Adresse invalide");
      return;
    }

    try {
      setCheckLoading(true);
      const tokenContract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
      const balanceRaw = await tokenContract.balanceOf(checkAddress);
      const formattedBalance = ethers.formatUnits(balanceRaw, 18);
      setCheckBalance(formattedBalance);
    } catch (err) {
      setAdminError("Erreur lors de la vérification du solde");
    } finally {
      setCheckLoading(false);
    }
  }

  async function handleMint() {
    setAdminError(null);
    setAdminSuccess(null);

    if (!mintTo.trim() || !mintAmount.trim()) {
      setAdminError("Remplissez tous les champs");
      return;
    }

    if (!ethers.isAddress(mintTo)) {
      setAdminError("Adresse invalide");
      return;
    }

    try {
      setMintLoading(true);
      const tokenContract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);
      const amountInWei = ethers.parseUnits(mintAmount, 18);

      const tx = await tokenContract.mint(mintTo, amountInWei);
      await tx.wait();

      setAdminSuccess(`✅ ${mintAmount} ${tokenSymbol} mintés avec succès`);
      setMintTo("");
      setMintAmount("");

      await fetchTokenData(provider, signer, account);
    } catch (err) {
      setAdminError(err.message || "Erreur lors du minting");
    } finally {
      setMintLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>📊 IsmaelToken Dashboard</h1>

        {loading && <p style={styles.loading}>⏳ Chargement...</p>}

        {error && <div style={styles.error}>⚠️ {error}</div>}

        {!loading && account && (
          <>
            {/* Tabs Navigation */}
            <div style={styles.tabsNav}>
              <button
                onClick={() => setActiveTab("dashboard")}
                style={{
                  ...styles.tabButton,
                  background: activeTab === "dashboard" ? "#667eea" : "#ddd"
                }}
              >
                📊 Accueil
              </button>
              <button
                onClick={() => setActiveTab("transfer")}
                style={{
                  ...styles.tabButton,
                  background: activeTab === "transfer" ? "#667eea" : "#ddd"
                }}
              >
                💸 Envoyer
              </button>
              <button
                onClick={() => setActiveTab("check")}
                style={{
                  ...styles.tabButton,
                  background: activeTab === "check" ? "#667eea" : "#ddd"
                }}
              >
                🔍 Vérifier
              </button>
              {isOwner && (
                <button
                  onClick={() => setActiveTab("admin")}
                  style={{
                    ...styles.tabButton,
                    background: activeTab === "admin" ? "#667eea" : "#ddd"
                  }}
                >
                  🔐 Admin
                </button>
              )}
              <button
                onClick={() => setActiveTab("history")}
                style={{
                  ...styles.tabButton,
                  background: activeTab === "history" ? "#667eea" : "#ddd"
                }}
              >
                📜 Historique
              </button>
            </div>

            {/* Dashboard Tab */}
            {activeTab === "dashboard" && (
              <div>
                <div style={styles.infoBlock}>
                  <label style={styles.label}>Réseau:</label>
                  <p style={styles.value}>{network || "Non détecté"}</p>
                </div>

                <div style={styles.infoBlock}>
                  <label style={styles.label}>Votre compte:</label>
                  <div style={styles.addressContainer}>
                    <p style={styles.value}>{account.slice(0, 6)}...{account.slice(-4)}</p>
                    <button
                      onClick={() => copyToClipboard(account, "account")}
                      style={{
                        ...styles.copyButton,
                        background: copiedAddress === "account" ? "#4caf50" : "#667eea"
                      }}
                    >
                      {copiedAddress === "account" ? "✓" : "📋"}
                    </button>
                  </div>
                </div>

                <div style={styles.infoBlock}>
                  <label style={styles.label}>Solde {tokenSymbol}:</label>
                  <p style={styles.balanceValue}>
                    {parseFloat(balance).toFixed(2)} {tokenSymbol}
                  </p>
                </div>

                <div style={styles.statsGrid}>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Supply Totale</p>
                    <p style={styles.statValue}>{parseFloat(maxSupply).toFixed(0)}</p>
                  </div>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Nom</p>
                    <p style={styles.statValue}>{tokenName}</p>
                  </div>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Symbole</p>
                    <p style={styles.statValue}>{tokenSymbol}</p>
                  </div>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Propriétaire</p>
                    <p style={styles.statValue}>{owner?.slice(0, 6)}...{owner?.slice(-4)}</p>
                  </div>
                </div>

                {isOwner && (
                  <div style={styles.adminBadge}>
                    👑 Vous êtes le propriétaire du contrat
                  </div>
                )}
              </div>
            )}

            {/* Transfer Tab */}
            {activeTab === "transfer" && (
              <div style={styles.transferSection}>
                <h2 style={styles.sectionTitle}>💸 Envoyer des tokens</h2>

                {transferSuccess && (
                  <div style={styles.success}>
                    {transferSuccess}
                    {txHash && (
                      <div style={styles.txHashContainer}>
                        <p style={styles.txHash}>
                          Hash: {txHash.slice(0, 10)}...{txHash.slice(-8)}
                        </p>
                        <button
                          onClick={() => copyToClipboard(txHash, "txHash")}
                          style={{
                            ...styles.copyButton,
                            background: copiedAddress === "txHash" ? "#4caf50" : "#2e7d32"
                          }}
                        >
                          {copiedAddress === "txHash" ? "✓" : "📋"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {transferError && <div style={styles.error}>{transferError}</div>}

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Adresse du destinataire:</label>
                  <input
                    type="text"
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    placeholder="0x..."
                    style={styles.input}
                    disabled={transferLoading}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Montant ({tokenSymbol}):</label>
                  <input
                    type="number"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    style={styles.input}
                    disabled={transferLoading}
                  />
                </div>

                <button
                  onClick={handleTransfer}
                  style={{
                    ...styles.button,
                    opacity: transferLoading ? 0.6 : 1,
                    cursor: transferLoading ? "not-allowed" : "pointer"
                  }}
                  disabled={transferLoading}
                >
                  {transferLoading ? "⏳ Envoi en cours..." : "✉️ Envoyer"}
                </button>
              </div>
            )}

            {/* Check Balance Tab */}
            {activeTab === "check" && (
              <div style={styles.transferSection}>
                <h2 style={styles.sectionTitle}>🔍 Vérifier le solde d'une adresse</h2>

                {adminError && <div style={styles.error}>{adminError}</div>}

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Adresse:</label>
                  <input
                    type="text"
                    value={checkAddress}
                    onChange={(e) => setCheckAddress(e.target.value)}
                    placeholder="0x..."
                    style={styles.input}
                    disabled={checkLoading}
                  />
                </div>

                <button
                  onClick={handleCheckBalance}
                  style={{
                    ...styles.button,
                    opacity: checkLoading ? 0.6 : 1,
                    cursor: checkLoading ? "not-allowed" : "pointer"
                  }}
                  disabled={checkLoading}
                >
                  {checkLoading ? "⏳ Vérification..." : "🔍 Vérifier"}
                </button>

                {checkBalance !== null && (
                  <div style={styles.success}>
                    ✅ Solde: <strong>{parseFloat(checkBalance).toFixed(2)} {tokenSymbol}</strong>
                  </div>
                )}
              </div>
            )}

            {/* Admin Tab */}
            {activeTab === "admin" && isOwner && (
              <div style={styles.transferSection}>
                <h2 style={styles.sectionTitle}>🔐 Fonctions d'Administration</h2>

                {adminError && <div style={styles.error}>{adminError}</div>}
                {adminSuccess && <div style={styles.success}>{adminSuccess}</div>}

                <h3 style={styles.subTitle}>Minter de nouveaux tokens</h3>
                
                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Adresse destinataire:</label>
                  <input
                    type="text"
                    value={mintTo}
                    onChange={(e) => setMintTo(e.target.value)}
                    placeholder="0x..."
                    style={styles.input}
                    disabled={mintLoading}
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.formLabel}>Montant ({tokenSymbol}):</label>
                  <input
                    type="number"
                    value={mintAmount}
                    onChange={(e) => setMintAmount(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    style={styles.input}
                    disabled={mintLoading}
                  />
                </div>

                <button
                  onClick={handleMint}
                  style={{
                    ...styles.button,
                    opacity: mintLoading ? 0.6 : 1,
                    cursor: mintLoading ? "not-allowed" : "pointer"
                  }}
                  disabled={mintLoading}
                >
                  {mintLoading ? "⏳ Minting..." : "🪙 Minter"}
                </button>
              </div>
            )}

            {/* History Tab */}
            {activeTab === "history" && (
              <div style={styles.transferSection}>
                <h2 style={styles.sectionTitle}>📜 Historique des transactions</h2>

                {transactions.length === 0 ? (
                  <p style={styles.emptyHistory}>Aucune transaction enregistrée</p>
                ) : (
                  <div style={styles.historyList}>
                    {transactions.map((tx, idx) => (
                      <div key={idx} style={styles.historyItem}>
                        <div>
                          <p style={styles.historyType}>
                            {tx.type === "envoi" ? "📤" : "📥"} {tx.type === "envoi" ? "Envoi" : "Réception"}
                          </p>
                          <p style={styles.historyAddress}>{tx.to.slice(0, 10)}...{tx.to.slice(-8)}</p>
                          <p style={styles.historyTime}>{tx.timestamp}</p>
                        </div>
                        <div style={styles.historyAmount}>
                          {tx.amount} {tokenSymbol}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    padding: "20px",
    fontFamily: "Arial, sans-serif"
  },
  card: {
    maxWidth: "700px",
    margin: "0 auto",
    background: "white",
    borderRadius: "12px",
    padding: "30px",
    boxShadow: "0 10px 30px rgba(0,0,0,0.2)"
  },
  title: {
    textAlign: "center",
    color: "#333",
    marginBottom: "30px",
    fontSize: "24px"
  },
  tabsNav: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap"
  },
  tabButton: {
    padding: "10px 15px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: "bold",
    color: "white",
    transition: "all 0.3s"
  },
  infoBlock: {
    marginBottom: "20px",
    padding: "15px",
    background: "#f5f5f5",
    borderRadius: "8px"
  },
  label: {
    fontWeight: "bold",
    color: "#666",
    display: "block",
    fontSize: "12px",
    textTransform: "uppercase",
    marginBottom: "8px"
  },
  value: {
    color: "#333",
    margin: "0",
    fontSize: "14px",
    wordBreak: "break-all"
  },
  balanceValue: {
    color: "#667eea",
    margin: "0",
    fontSize: "24px",
    fontWeight: "bold"
  },
  loading: {
    textAlign: "center",
    color: "#666",
    fontSize: "16px"
  },
  error: {
    background: "#ffebee",
    color: "#c62828",
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "20px",
    border: "1px solid #ef5350"
  },
  success: {
    background: "#e8f5e9",
    color: "#2e7d32",
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "20px",
    border: "1px solid #4caf50"
  },
  transferSection: {
    marginTop: "20px"
  },
  sectionTitle: {
    color: "#333",
    fontSize: "18px",
    marginBottom: "20px"
  },
  subTitle: {
    color: "#667eea",
    fontSize: "14px",
    marginTop: "20px",
    marginBottom: "15px"
  },
  formGroup: {
    display: "flex",
    flexDirection: "column",
    marginBottom: "15px"
  },
  formLabel: {
    fontWeight: "bold",
    color: "#333",
    marginBottom: "8px",
    fontSize: "14px"
  },
  input: {
    padding: "12px",
    border: "1px solid #ddd",
    borderRadius: "8px",
    fontSize: "14px",
    fontFamily: "Arial, sans-serif"
  },
  button: {
    padding: "12px",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer"
  },
  addressContainer: {
    display: "flex",
    alignItems: "center",
    gap: "10px"
  },
  copyButton: {
    padding: "8px 12px",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "bold",
    flex: "0 0 auto"
  },
  txHashContainer: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginTop: "8px"
  },
  txHash: {
    margin: "0",
    fontSize: "12px",
    opacity: 0.8
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "15px",
    marginTop: "20px"
  },
  statCard: {
    background: "#f0f0f0",
    padding: "15px",
    borderRadius: "8px",
    textAlign: "center"
  },
  statLabel: {
    color: "#666",
    fontSize: "12px",
    margin: "0 0 8px 0",
    textTransform: "uppercase"
  },
  statValue: {
    color: "#667eea",
    fontSize: "16px",
    fontWeight: "bold",
    margin: "0"
  },
  adminBadge: {
    background: "#fff3e0",
    color: "#e65100",
    padding: "12px",
    borderRadius: "8px",
    marginTop: "20px",
    textAlign: "center",
    fontWeight: "bold",
    border: "2px solid #ffb74d"
  },
  emptyHistory: {
    textAlign: "center",
    color: "#999",
    padding: "20px"
  },
  historyList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px"
  },
  historyItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px",
    background: "#f5f5f5",
    borderRadius: "8px",
    borderLeft: "4px solid #667eea"
  },
  historyType: {
    color: "#667eea",
    fontWeight: "bold",
    margin: "0 0 5px 0"
  },
  historyAddress: {
    color: "#666",
    fontSize: "12px",
    margin: "0 0 5px 0"
  },
  historyTime: {
    color: "#999",
    fontSize: "11px",
    margin: "0"
  },
  historyAmount: {
    color: "#2e7d32",
    fontWeight: "bold",
    fontSize: "14px"
  }
};

export default App;