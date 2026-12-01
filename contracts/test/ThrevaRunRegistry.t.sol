// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ThrevaRunRegistry as R} from "../src/ThrevaRunRegistry.sol";
import {ThrevaScore as S} from "../src/ThrevaScore.sol";

contract ScoreHarness {
    function pack(uint16 a, uint16 b, uint16 c, uint16 d) external pure returns (uint64) {
        return S.pack(a, b, c, d);
    }

    function unpack(uint64 t) external pure returns (uint16, uint16, uint16, uint16) {
        return S.unpack(t);
    }

    function scoreBps(uint64 t) external pure returns (uint256) {
        return S.scoreBps(t);
    }

    function verdict(uint64 a, uint64 b) external pure returns (uint8) {
        return S.verdict(a, b);
    }

    function valid(uint64 t) external pure returns (bool) {
        return S.valid(t);
    }
}

contract ThrevaRunRegistryTest is Test {
    R reg;
    ScoreHarness h;
    address alice = address(0xA11CE);
    address bob = address(0xB0B);
    address carol = address(0xCA201);

    string constant MA = "meta-llama/llama-3.1-8b-instruct";
    string constant MB = "openai/gpt-4.1-mini";

    function setUp() public {
        reg = new R();
        h = new ScoreHarness();
    }

    function _input() internal pure returns (R.RunInput memory r) {
        r.reportHash = keccak256("report");
        r.instructionHash = keccak256("instruction");
        r.outputAHash = keccak256("answer a");
        r.outputBHash = keccak256("answer b");
        r.estCostA = 410;
        r.estCostB = 4_180;
        r.actualCostA = 0;
        r.actualCostB = 0;
        r.tallyA = S.pack(2, 3, 5, 6);
        r.tallyB = S.pack(3, 3, 6, 6);
        r.flags = 2; // sample
    }

    function _anchor(address who) internal returns (uint256) {
        vm.prank(who);
        return reg.anchorRun(_input(), MA, MB);
    }

    // ---------------------------------------------------------------- score library

    function test_score_pack_roundtrip() public view {
        uint64 t = h.pack(1, 2, 3, 4);
        (uint16 a, uint16 b, uint16 c, uint16 d) = h.unpack(t);
        assertEq(a, 1);
        assertEq(b, 2);
        assertEq(c, 3);
        assertEq(d, 4);
    }

    function test_score_values() public view {
        assertEq(h.scoreBps(h.pack(2, 3, 5, 6)), 7777); // 7 of 9
        assertEq(h.scoreBps(h.pack(0, 0, 0, 0)), 0);
        assertEq(h.scoreBps(h.pack(4, 4, 0, 0)), 10_000);
        assertEq(h.verdict(h.pack(2, 3, 5, 6), h.pack(3, 3, 6, 6)), 2);
        assertEq(h.verdict(h.pack(3, 3, 6, 6), h.pack(2, 3, 5, 6)), 1);
        assertEq(h.verdict(h.pack(1, 2, 0, 0), h.pack(0, 0, 1, 2)), 3);
        assertEq(h.verdict(0, 0), 0);
        assertEq(h.verdict(h.pack(0, 1, 0, 0), 0), 3, "claims with none found ties with no claims");
        assertFalse(h.valid(h.pack(2, 1, 0, 0)));
        assertFalse(h.valid(h.pack(0, 0, 3, 2)));
    }

    function testFuzz_score_bounds(uint16 qf, uint16 qt, uint16 nf, uint16 nt) public view {
        uint64 t = h.pack(qf, qt, nf, nt);
        (uint16 a, uint16 b, uint16 c, uint16 d) = h.unpack(t);
        assertEq(a, qf);
        assertEq(b, qt);
        assertEq(c, nf);
        assertEq(d, nt);
        if (h.valid(t)) assertLe(h.scoreBps(t), 10_000);
    }

    function testFuzz_verdict_symmetry(uint64 a, uint64 b) public view {
        uint8 v1 = h.verdict(a, b);
        uint8 v2 = h.verdict(b, a);
        if (v1 == 1) assertEq(v2, 2);
        else if (v1 == 2) assertEq(v2, 1);
        else assertEq(v1, v2);
    }

    // ---------------------------------------------------------------- anchor

    function test_anchor_stores_everything() public {
        uint256 id = _anchor(alice);
        assertEq(id, 1);
        R.Run memory r = reg.run(1);
        assertEq(r.author, alice);
        assertEq(r.modelAHash, keccak256(bytes(MA)));
        assertEq(r.modelBHash, keccak256(bytes(MB)));
        assertEq(r.estCostB, 4_180);
        assertEq(r.verdict, 2);
        assertEq(r.flags, 2);
        assertEq(r.chainBlock, uint64(block.number), "falls back to block.number without ArbSys");
        (uint256 sa, uint256 sb, uint8 v) = reg.scores(1);
        assertEq(sa, 7777);
        assertEq(sb, 10_000);
        assertEq(v, 2);
    }

    function test_anchor_emits() public {
        vm.expectEmit(true, true, true, false);
        emit R.RunAnchored(1, alice, keccak256("report"), "", "", _input(), 0, 0);
        _anchor(alice);
    }

    function test_anchor_repeated_refused() public {
        _anchor(alice);
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_ALREADY_ANCHORED()));
        vm.prank(bob);
        reg.anchorRun(_input(), MA, MB);
        // swapping the sides is a different run
        R.RunInput memory r = _input();
        (r.outputAHash, r.outputBHash) = (r.outputBHash, r.outputAHash);
        vm.prank(bob);
        reg.anchorRun(r, MB, MA);
        assertEq(reg.runCount(), 2);
    }

    function test_anchor_hostile_inputs() public {
        R.RunInput memory r = _input();
        r.reportHash = 0;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_ZERO_HASH());
        r = _input();
        assertEq(reg.checkAnchor(r, MA, MA), reg.R_SAME_MODEL());
        assertEq(reg.checkAnchor(r, "", MB), reg.R_MODEL_ID());
        assertEq(reg.checkAnchor(r, "model with space", MB), reg.R_MODEL_ID());
        assertEq(reg.checkAnchor(r, string(abi.encodePacked("model", hex"e280ae")), MB), reg.R_MODEL_ID(), "bidi override refused");
        bytes memory long = new bytes(97);
        for (uint256 i; i < 97; ++i) long[i] = "a";
        assertEq(reg.checkAnchor(r, string(long), MB), reg.R_MODEL_ID());
        r.tallyA = S.pack(4, 3, 0, 0);
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_BAD_TALLY());
        r = _input();
        r.flags = 4;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_BAD_FLAGS());
        r.flags = 2;
        r.actualCostA = 5;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_BAD_FLAGS(), "a sample has no actual cost");
        r.flags = 0;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_BAD_FLAGS(), "actual cost needs the flag");
        r.flags = 3;
        r.actualCostA = 0;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_BAD_FLAGS(), "sample and actual at once");
        r = _input();
        r.estCostA = reg.MAX_COST_MICRO_USD() + 1;
        assertEq(reg.checkAnchor(r, MA, MB), reg.R_COST_CAP());
        r = _input();
        r.flags = 1;
        r.actualCostA = 380;
        r.actualCostB = 3_900;
        assertEq(reg.checkAnchor(r, MA, MB), 0, "a live run with actual costs passes");
    }

    function test_anchor_reverts_with_all_bits() public {
        R.RunInput memory r = _input();
        r.outputBHash = 0;
        r.tallyB = S.pack(9, 1, 0, 0);
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_ZERO_HASH() | reg.R_SAME_MODEL() | reg.R_BAD_TALLY()));
        reg.anchorRun(r, MA, MA);
    }

    // ---------------------------------------------------------------- picks

    function test_pick_and_supersede() public {
        _anchor(alice);
        R.RunInput memory r2 = _input();
        r2.outputAHash = keccak256("another answer");
        vm.prank(alice);
        reg.anchorRun(r2, MA, MB);

        vm.prank(bob);
        uint256 p1 = reg.recordPick(1, "token supply summary", 2, keccak256("note"));
        assertEq(reg.currentPick(bob, keccak256("token supply summary")), p1);
        assertEq(reg.pick(p1).modelHash, keccak256(bytes(MB)));

        // a second first-pick for the same task is refused
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_PICK_EXISTS()));
        vm.prank(bob);
        reg.recordPick(2, "token supply summary", 1, 0);

        // another researcher has their own pick for the same task
        vm.prank(carol);
        reg.recordPick(1, "token supply summary", 1, 0);

        // only bob supersedes bob's pick, with a reason
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_NOT_YOURS()));
        vm.prank(carol);
        reg.supersedePick(p1, 2, 1, "cheaper and found every quote");
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_REASON()));
        vm.prank(bob);
        reg.supersedePick(p1, 2, 1, "no");
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_SAME_CHOICE()));
        vm.prank(bob);
        reg.supersedePick(p1, 1, 2, "same thing again");

        vm.prank(bob);
        uint256 p2 = reg.supersedePick(p1, 2, 1, "cheaper and found every quote");
        assertEq(reg.pick(p1).supersededBy, p2);
        assertEq(reg.pick(p2).previous, p1);
        assertEq(reg.pick(p2).reasonHash, keccak256("cheaper and found every quote"));
        assertEq(reg.pick(p2).modelHash, keccak256(bytes(MA)));
        assertEq(reg.currentPick(bob, keccak256("token supply summary")), p2);

        // the old pick cannot be superseded again
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_SUPERSEDED()));
        vm.prank(bob);
        reg.supersedePick(p1, 1, 1, "trying again");
    }

    function test_pick_hostile() public {
        assertEq(reg.checkPick(bob, 1, "t", 1), reg.R_NO_RUN());
        _anchor(alice);
        assertEq(reg.checkPick(bob, 1, "t", 0), reg.R_BAD_SIDE());
        assertEq(reg.checkPick(bob, 1, "t", 3), reg.R_BAD_SIDE());
        assertEq(reg.checkPick(bob, 1, "", 1), reg.R_TASK_LABEL());
        bytes memory long = new bytes(65);
        assertEq(reg.checkPick(bob, 1, string(long), 1), reg.R_TASK_LABEL());
        assertEq(reg.checkSupersede(bob, 9, 1, 1, "reason"), reg.R_NO_PICK());
        assertEq(reg.checkSupersede(bob, 0, 0, 0, ""), reg.R_NO_PICK() | reg.R_NO_RUN() | reg.R_BAD_SIDE() | reg.R_REASON());
    }

    // ---------------------------------------------------------------- re-checks

    function test_recheck() public {
        _anchor(alice);
        R.Run memory r = reg.run(1);
        bytes32 ver = keccak256("threva-checker-v1");

        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_SELF_RECHECK()));
        vm.prank(alice);
        reg.attachRecheck(1, r.tallyA, r.tallyB, ver);

        vm.prank(bob);
        uint32 i1 = reg.attachRecheck(1, r.tallyA, r.tallyB, ver);
        assertEq(i1, 1);
        assertTrue(reg.recheck(1, 1).agrees);

        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_ALREADY_RECHECKED()));
        vm.prank(bob);
        reg.attachRecheck(1, r.tallyA, r.tallyB, ver);

        vm.prank(carol);
        reg.attachRecheck(1, S.pack(1, 3, 5, 6), r.tallyB, ver);
        assertFalse(reg.recheck(1, 2).agrees);
        R.Run memory after_ = reg.run(1);
        assertEq(after_.rechecks, 2);
        assertEq(after_.agreeing, 1);
        assertEq(after_.tallyA, r.tallyA, "a re-check never edits the anchored tallies");
        assertEq(reg.recheckCount(), 2);

        assertEq(reg.checkRecheck(bob, 7, 0, 0, ver), reg.R_NO_RUN());
        assertEq(reg.checkRecheck(address(0xD0), 1, S.pack(5, 1, 0, 0), 0, 0), reg.R_BAD_TALLY() | reg.R_ZERO_HASH());
    }

    function test_recheck_cap() public {
        _anchor(alice);
        for (uint160 i = 1; i <= 32; ++i) {
            vm.prank(address(0x1000 + i));
            reg.attachRecheck(1, 0, 0, keccak256("v"));
        }
        vm.expectRevert(abi.encodeWithSelector(R.Refused.selector, reg.R_RECHECK_FULL()));
        vm.prank(address(0x9999));
        reg.attachRecheck(1, 0, 0, keccak256("v"));
    }

    function test_not_payable_and_no_admin() public {
        (bool ok,) = address(reg).call{value: 1}("");
        assertFalse(ok, "no receive");
        vm.deal(address(this), 1 ether);
        (ok,) = address(reg).call{value: 1}(abi.encodeWithSelector(reg.runCount.selector));
        assertFalse(ok, "views are not payable");
    }

    function testFuzz_anchor_any_valid(bytes32 a, bytes32 b, uint64 ea, uint64 eb, uint16 qf, uint16 qt) public {
        vm.assume(a != 0 && b != 0);
        qf = uint16(bound(qf, 0, qt));
        R.RunInput memory r = _input();
        r.reportHash = a;
        r.outputAHash = b;
        r.estCostA = uint64(bound(ea, 0, reg.MAX_COST_MICRO_USD()));
        r.estCostB = uint64(bound(eb, 0, reg.MAX_COST_MICRO_USD()));
        r.tallyA = S.pack(qf, qt, 0, 0);
        uint256 id = reg.anchorRun(r, MA, MB);
        assertEq(reg.run(id).tallyA, r.tallyA);
        assertLe(reg.run(id).verdict, 3);
    }

    function testFuzz_pick_side(uint8 side) public {
        _anchor(alice);
        uint256 bits = reg.checkPick(bob, 1, "task", side);
        if (side == 1 || side == 2) assertEq(bits, 0);
        else assertEq(bits, reg.R_BAD_SIDE());
    }
}
