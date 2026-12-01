// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ThrevaRunRegistry as R} from "../src/ThrevaRunRegistry.sol";
import {ThrevaScore as S} from "../src/ThrevaScore.sol";

/// Drives the registry with random anchors, picks, supersedes and re-checks from a few wallets.
contract ThrevaHandler is Test {
    R public reg;
    address[4] public actors = [address(0x101), address(0x102), address(0x103), address(0x104)];
    string[3] tasks = ["supply summary", "governance digest", "fee changes"];
    string[4] models = ["m/a", "m/b", "m/c", "m/d"];
    uint256 public anchored;
    uint256 public supersedes;

    constructor(R r) {
        reg = r;
    }

    function anchor(uint256 who, uint256 seed, uint8 qf, uint8 qt, uint8 nf, uint8 nt, uint8 ma, uint8 mb) external {
        R.RunInput memory r;
        r.reportHash = keccak256(abi.encode("report", seed % 5));
        r.instructionHash = keccak256(abi.encode("instr", seed % 3));
        r.outputAHash = keccak256(abi.encode("a", seed));
        r.outputBHash = keccak256(abi.encode("b", seed));
        r.estCostA = uint64(seed % 10_000);
        r.estCostB = uint64((seed >> 8) % 100_000);
        r.tallyA = S.pack(qf % 6, qt % 6, nf % 9, nt % 9);
        r.tallyB = S.pack(qt % 6, qt % 6, nt % 9, nt % 9);
        r.flags = 2;
        vm.prank(actors[who % 4]);
        try reg.anchorRun(r, models[ma % 4], models[mb % 4]) {
            anchored++;
        } catch {}
    }

    function pick(uint256 who, uint256 runSeed, uint8 task, uint8 side) external {
        uint256 n = reg.runCount();
        if (n == 0) return;
        vm.prank(actors[who % 4]);
        try reg.recordPick(1 + (runSeed % n), tasks[task % 3], 1 + (side % 2), 0) {} catch {}
    }

    function supersede(uint256 who, uint256 pickSeed, uint256 runSeed, uint8 side) external {
        uint256 p = reg.pickCount();
        uint256 n = reg.runCount();
        if (p == 0 || n == 0) return;
        vm.prank(actors[who % 4]);
        try reg.supersedePick(1 + (pickSeed % p), 1 + (runSeed % n), 1 + (side % 2), "better source score") {
            supersedes++;
        } catch {}
    }

    function recheck(uint256 who, uint256 runSeed, bool same) external {
        uint256 n = reg.runCount();
        if (n == 0) return;
        uint256 id = 1 + (runSeed % n);
        R.Run memory r = reg.run(id);
        vm.prank(actors[who % 4]);
        try reg.attachRecheck(id, same ? r.tallyA : 0, r.tallyB, keccak256("v1")) {} catch {}
    }

    function actorCount() external pure returns (uint256) {
        return 4;
    }
}

contract ThrevaRunRegistryInvariantTest is Test {
    R reg;
    ThrevaHandler handler;

    function setUp() public {
        reg = new R();
        handler = new ThrevaHandler(reg);
        targetContract(address(handler));
    }

    /// Every anchored run has valid tallies, two different models, a verdict matching its tallies, and never more agreeing
    /// re-checks than re-checks.
    function invariant_runs_consistent() public view {
        uint256 n = reg.runCount();
        assertEq(n, handler.anchored());
        for (uint256 i = 1; i <= n; ++i) {
            R.Run memory r = reg.run(i);
            assertTrue(S.valid(r.tallyA) && S.valid(r.tallyB));
            assertTrue(r.modelAHash != r.modelBHash);
            assertEq(r.verdict, S.verdict(r.tallyA, r.tallyB));
            assertLe(r.agreeing, r.rechecks);
            assertLe(r.rechecks, reg.MAX_RECHECKS());
            assertTrue(r.author != address(0));
        }
    }

    /// Each researcher has at most one current pick per task, the current pointer is never superseded, and superseded picks
    /// link both ways.
    function invariant_picks_chain() public view {
        uint256 p = reg.pickCount();
        for (uint256 i = 1; i <= p; ++i) {
            R.Pick memory k = reg.pick(i);
            uint256 cur = reg.currentPick(k.researcher, k.taskHash);
            if (k.supersededBy == 0) assertEq(cur, i, "a pick that is not superseded is the current one");
            else {
                assertTrue(cur != i);
                R.Pick memory next = reg.pick(k.supersededBy);
                assertEq(next.previous, i);
                assertEq(next.researcher, k.researcher);
                assertEq(next.taskHash, k.taskHash);
                assertGt(k.supersededBy, i);
            }
            assertTrue(k.side == 1 || k.side == 2);
            assertTrue(k.runId >= 1 && k.runId <= reg.runCount());
        }
    }

    function invariant_no_balance() public view {
        assertEq(address(reg).balance, 0);
    }
}
