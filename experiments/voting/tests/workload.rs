use collide_voting::{Voting, VotingClient};
use soroban_sdk::{
    testutils::Address as _,
    xdr::{LedgerKey, Limits, ScVal, WriteXdr},
    Address, Env,
};
use std::{collections::BTreeMap, fmt::Write};

#[test]
fn compare_votes() {
    let env = Env::default();
    env.mock_all_auths();
    let (contract, setup_nonces) = match std::env::var_os("COLLIDE_VOTING_WASM") {
        Some(path) => {
            let wasm = std::fs::read(path).unwrap();
            (env.register(wasm.as_slice(), ()), 1)
        }
        None => (env.register(Voting, ()), 0),
    };
    let client = VotingClient::new(&env, &contract);
    let voters: Vec<_> = (0..100).map(|_| Address::generate(&env)).collect();
    // Mocked address authorization adds a fresh temporary nonce. Track it
    // separately from the contract's persistent application writes.
    let snapshot = |expected_nonces: usize| {
        let mut nonces = 0;
        let entries = env
            .to_ledger_snapshot()
            .ledger_entries
            .into_iter()
            .filter(|(key, _)| match key.as_ref() {
                LedgerKey::ContractData(data) if matches!(data.key, ScVal::LedgerKeyNonce(_)) => {
                    nonces += 1;
                    false
                }
                _ => true,
            })
            .collect::<BTreeMap<_, _>>();
        assert_eq!(nonces, setup_nonces + expected_nonces);
        entries
    };
    assert_eq!(client.total(&7), 0);
    let mut previous = snapshot(0);
    let mut trace = String::new();
    for (i, voter) in voters.iter().enumerate() {
        assert!(client.vote(voter, &7));
        assert_eq!(env.auths()[0].0, *voter);
        let next = snapshot(i + 1);
        assert!(previous.keys().all(|key| next.contains_key(key)));
        let changed: Vec<_> = next
            .iter()
            .filter(|(key, value)| previous.get(*key) != Some(*value))
            .collect();
        assert_eq!(changed.len(), 2);
        write!(trace, "vote{i:03}").unwrap();
        for (key, _) in changed {
            trace.push(' ');
            for byte in key.to_xdr(Limits::none()).unwrap() {
                write!(trace, "{byte:02x}").unwrap();
            }
        }
        trace.push('\n');
        previous = next;
    }
    assert_eq!(client.total(&7), 100);
    for voter in &voters {
        assert!(!client.vote(voter, &7));
        assert!(!client.vote(voter, &8));
    }
    assert_eq!(client.total(&7), 100);
    assert_eq!(client.total(&8), 0);
    assert_eq!(snapshot(300), previous);
    let name = if cfg!(feature = "partitioned") {
        "partitioned"
    } else {
        "global"
    };
    std::fs::create_dir_all("target").unwrap();
    std::fs::write(format!("target/{name}.txt"), trace).unwrap();
}
