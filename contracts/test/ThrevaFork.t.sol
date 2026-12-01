// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test, console2} from "forge-std/Test.sol";
import {ThrevaRunRegistry as R} from "../src/ThrevaRunRegistry.sol";
import {ThrevaScore as S} from "../src/ThrevaScore.sol";

/// Fork tests against Robinhood Chain mainnet. Run:
///   forge test --match-contract Fork --fork-url <robinhood rpc> --evm-version cancun
contract ThrevaForkTest is Test {
    modifier onlyFork() {
        if (block.chainid != 4663) {
            console2.log("skipped: not a Robinhood Chain fork");
            return;
        }
        _;
    }

    function test_fork_chainBlock_is_the_chain_number() public onlyFork {
        R reg = new R();
        uint64 head = reg.chainBlock();
        assertGt(head, 100_000_000, "Robinhood Chain block numbers, not the parent chain's");
        // forge's fork EVM has no ArbSys precompile, so chainBlock() falls back to the fork's block.number (the L2 number
        // here). On the live chain ArbSys answers; verify-deployment calls chainBlock() against the real contract.
        assertEq(head, uint64(block.number));
    }

    function test_fork_full_flow_and_gas() public onlyFork {
        uint256 g = gasleft();
        R reg = new R();
        console2.log("deploy gas (approx, in-test)", g - gasleft());
        R.RunInput memory r;
        r.reportHash = keccak256("report");
        r.instructionHash = keccak256("instruction");
        r.outputAHash = keccak256("a");
        r.outputBHash = keccak256("b");
        r.estCostA = 400;
        r.estCostB = 4_000;
        r.actualCostA = 380;
        r.actualCostB = 3_950;
        r.tallyA = S.pack(2, 3, 5, 6);
        r.tallyB = S.pack(3, 3, 6, 6);
        r.flags = 1;
        g = gasleft();
        uint256 id = reg.anchorRun(r, "meta-llama/llama-3.1-8b-instruct", "openai/gpt-4.1-mini");
        console2.log("anchorRun gas", g - gasleft());
        assertEq(reg.run(id).chainBlock, reg.chainBlock());
        vm.prank(address(0xB0B));
        g = gasleft();
        reg.recordPick(id, "token supply summary", 2, bytes32(0));
        console2.log("recordPick gas", g - gasleft());
        vm.prank(address(0xCA201));
        g = gasleft();
        reg.attachRecheck(id, r.tallyA, r.tallyB, keccak256("threva-checker-v1"));
        console2.log("attachRecheck gas", g - gasleft());
        assertEq(reg.run(id).agreeing, 1);
    }
}
