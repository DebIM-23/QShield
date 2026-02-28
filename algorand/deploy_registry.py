"""
Deploy NotarizationRegistry to Algorand testnet.
Run AFTER: python algorand/notarization_registry.py  (compiles TEAL)

Usage:
    python algorand/deploy_registry.py
"""
import os, base64
from algosdk.v2client import algod
from algosdk import transaction, account, mnemonic
from dotenv import load_dotenv

load_dotenv()

ALGOD_URL   = os.getenv("ALGOD_URL",   "https://testnet-api.algonode.cloud")
ALGOD_TOKEN = os.getenv("ALGOD_TOKEN", "")
MNEMONIC    = os.getenv("RELAY_MNEMONIC")

assert MNEMONIC, "Set RELAY_MNEMONIC in .env (25-word Algorand mnemonic)"


def compile_teal(client: algod.AlgodClient, teal_path: str) -> bytes:
    with open(teal_path) as f:
        source = f.read()
    result = client.compile(source)
    return base64.b64decode(result["result"])


def deploy():
    client   = algod.AlgodClient(ALGOD_TOKEN, ALGOD_URL)
    priv_key = mnemonic.to_private_key(MNEMONIC)
    address  = account.address_from_private_key(priv_key)

    print(f"Deploying from: {address}")
    info = client.account_info(address)
    print(f"Balance: {info['amount'] / 1e6:.4f} ALGO")
    assert info["amount"] > 1_000_000, "Need at least 1 ALGO for deployment"

    approval = compile_teal(client, "algorand/artifacts/approval.teal")
    clear    = compile_teal(client, "algorand/artifacts/clear.teal")

    sp = client.suggested_params()

    # Global state: 64 key-value pairs (max for Algorand)
    global_schema = transaction.StateSchema(num_uints=2, num_byte_slices=62)
    local_schema  = transaction.StateSchema(num_uints=0, num_byte_slices=0)

    txn = transaction.ApplicationCreateTxn(
        sender           = address,
        sp               = sp,
        on_complete      = transaction.OnComplete.NoOpOC,
        approval_program = approval,
        clear_program    = clear,
        global_schema    = global_schema,
        local_schema     = local_schema,
    )

    signed  = txn.sign(priv_key)
    tx_id   = client.send_transaction(signed)
    print(f"Deployment tx: {tx_id}")

    result  = transaction.wait_for_confirmation(client, tx_id, 4)
    app_id  = result["application-index"]
    print(f"\nNotarizationRegistry deployed! App ID: {app_id}")
    print(f"Explorer: https://testnet.algoexplorer.io/application/{app_id}")

    # Append to .env
    with open(".env", "a") as f:
        f.write(f"\nNOTARIZATION_APP_ID={app_id}\n")
    print(f"NOTARIZATION_APP_ID={app_id} appended to .env")
    return app_id


if __name__ == "__main__":
    deploy()
