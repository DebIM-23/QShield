"""
Algorand Notarization Registry — ARC-4 PyTeal Smart Contract
Stores Ethereum batch Merkle roots on Algorand for immutable cross-chain audit.

Deploy:
    python algorand/notarization_registry.py   # compiles TEAL
    python algorand/deploy_registry.py          # deploys to testnet
"""
from pyteal import *


def approval_program():
    """
    Global state layout (64 slots max):
      relay_wallet  (bytes)  : trusted relay address allowed to write
      total_batches (uint64) : total batches anchored

    Per-batch key  (batch_id as 8-byte big-endian):
      value = packed 61 bytes:
        [0:32]  merkle_root     (32 bytes)
        [32:40] eth_from_block  (8 bytes)
        [40:48] eth_to_block    (8 bytes)
        [48:52] batch_size      (4 bytes)
        [52]    max_threat      (1 byte)
        [53:61] algo_timestamp  (8 bytes)
    """

    # ── App args ─────────────────────────────────────────────────────────────
    action      = Txn.application_args[0]
    batch_id    = Txn.application_args[1]   # 8 bytes
    merkle_root = Txn.application_args[2]   # 32 bytes
    from_block  = Txn.application_args[3]   # 8 bytes
    to_block    = Txn.application_args[4]   # 8 bytes
    batch_size  = Txn.application_args[5]   # 4 bytes
    max_threat  = Txn.application_args[6]   # 1 byte

    relay_wallet_key  = Bytes("relay_wallet")
    total_batches_key = Bytes("total_batches")

    # ── Bootstrap ─────────────────────────────────────────────────────────────
    on_create = Seq([
        App.globalPut(relay_wallet_key,  Txn.sender()),
        App.globalPut(total_batches_key, Int(0)),
        Approve(),
    ])

    # ── Notarize ──────────────────────────────────────────────────────────────
    packed_value = Concat(
        merkle_root,
        from_block,
        to_block,
        batch_size,
        max_threat,
        Itob(Global.latest_timestamp()),
    )

    notarize = Seq([
        Assert(Txn.sender() == App.globalGet(relay_wallet_key)),
        Assert(Txn.application_args.length() == Int(7)),
        Assert(Len(merkle_root) == Int(32)),
        Assert(Len(from_block)  == Int(8)),
        Assert(Len(to_block)    == Int(8)),
        Assert(Len(batch_size)  == Int(4)),
        Assert(Len(max_threat)  == Int(1)),
        # Prevent overwriting an existing batch
        Assert(App.globalGet(batch_id) == Bytes("")),
        App.globalPut(batch_id, packed_value),
        App.globalPut(
            total_batches_key,
            App.globalGet(total_batches_key) + Int(1)
        ),
        Log(Concat(Bytes("anchored:"), batch_id, Bytes(":"), merkle_root)),
        Approve(),
    ])

    # ── Verify (read-only, logs packed value) ─────────────────────────────────
    verify = Seq([
        Assert(App.globalGet(batch_id) != Bytes("")),
        Log(App.globalGet(batch_id)),
        Approve(),
    ])

    # ── Update relay wallet (owner only) ──────────────────────────────────────
    new_relay = Txn.application_args[1]
    update_relay = Seq([
        Assert(Txn.sender() == App.globalGet(relay_wallet_key)),
        App.globalPut(relay_wallet_key, new_relay),
        Approve(),
    ])

    # ── Router ────────────────────────────────────────────────────────────────
    program = Cond(
        [Txn.application_id() == Int(0),          on_create],
        [action == Bytes("notarize"),              notarize],
        [action == Bytes("verify"),                verify],
        [action == Bytes("update_relay"),          update_relay],
    )

    return program


def clear_program():
    return Approve()


if __name__ == "__main__":
    import os
    os.makedirs("algorand/artifacts", exist_ok=True)

    approval_teal = compileTeal(
        approval_program(),
        mode=Mode.Application,
        version=8
    )
    clear_teal = compileTeal(
        clear_program(),
        mode=Mode.Application,
        version=8
    )

    with open("algorand/artifacts/approval.teal", "w") as f:
        f.write(approval_teal)
    with open("algorand/artifacts/clear.teal", "w") as f:
        f.write(clear_teal)

    print("TEAL compiled -> algorand/artifacts/")
    print(f"Approval program size: {len(approval_teal)} chars")
