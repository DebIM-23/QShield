const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

  // 1. Deploy DilithiumVerifier (trusts the deployer backend address initially)
  const backendAddress = process.env.BACKEND_SIGNER_ADDRESS || deployer.address;
  const Verifier = await ethers.getContractFactory("DilithiumVerifier");
  const verifier = await Verifier.deploy(backendAddress);
  await verifier.waitForDeployment();
  console.log("DilithiumVerifier:", await verifier.getAddress());

  // 2. Deploy PQCWallet
  const Wallet = await ethers.getContractFactory("PQCWallet");
  const wallet = await Wallet.deploy(await verifier.getAddress());
  await wallet.waitForDeployment();
  console.log("PQCWallet:", await wallet.getAddress());

  // 3. Deploy NotarizationEmitter (batch every 50 blocks)
  const BATCH_INTERVAL = parseInt(process.env.BATCH_INTERVAL_BLOCKS || "50");
  const Emitter = await ethers.getContractFactory("NotarizationEmitter");
  const emitter = await Emitter.deploy(await wallet.getAddress(), BATCH_INTERVAL);
  await emitter.waitForDeployment();
  console.log("NotarizationEmitter:", await emitter.getAddress());

  // 4. Wire emitter into wallet
  const tx = await wallet.setEmitter(await emitter.getAddress());
  await tx.wait();
  console.log("Emitter wired to wallet.");

  // 5. Write addresses to .env.contracts
  const addresses = {
    PQCWALLET_ADDRESS:              await wallet.getAddress(),
    DILITHIUM_VERIFIER_ADDRESS:     await verifier.getAddress(),
    NOTARIZATION_EMITTER_ADDRESS:   await emitter.getAddress(),
  };
  let envStr = "\n# ── Deployed Contract Addresses (auto-generated) ──\n";
  for (const [k, v] of Object.entries(addresses)) {
    envStr += `${k}=${v}\n`;
  }
  fs.appendFileSync(".env", envStr);
  console.log("\nAddresses appended to .env");
  console.log(addresses);
}

main().catch((e) => { console.error(e); process.exit(1); });
