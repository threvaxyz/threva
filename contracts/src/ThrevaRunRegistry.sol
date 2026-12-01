// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ThrevaScore as S} from "./ThrevaScore.sol";

/// @title ThrevaRunRegistry
/// @notice Public record of side-by-side model comparison runs. A run is one report + one instruction answered by two models.
///         Only hashes, model ids, costs (micro-USD) and source-check tallies are stored; the texts stay off chain.
///         - any wallet anchors a run;
///         - a researcher records a PICK (preferred model for a task label) that points at a run; a pick can later be
///           superseded by the same researcher, with a written reason, and the old pick stays readable;
///         - anyone except the run's author can attach an independent re-check (recomputed tallies), stored next to the run.
///         No funds, no owner, no admin, no upgrade, nothing payable.
contract ThrevaRunRegistry {
    // ------------------------------------------------------------------ reason bits (mirrored in src/lib/chain/reasons.ts)
    uint256 public constant R_ZERO_HASH = 1 << 0; // a required hash is zero
    uint256 public constant R_MODEL_ID = 1 << 1; // model id empty, too long or not printable ASCII
    uint256 public constant R_SAME_MODEL = 1 << 2; // both sides name the same model
    uint256 public constant R_BAD_TALLY = 1 << 3; // a tally says more found than checked
    uint256 public constant R_BAD_FLAGS = 1 << 4; // unknown flag bits, or a sample run with an actual cost
    uint256 public constant R_COST_CAP = 1 << 5; // a cost above MAX_COST_MICRO_USD
    uint256 public constant R_ALREADY_ANCHORED = 1 << 6; // the same run (same texts, same models) is already on record
    uint256 public constant R_NO_RUN = 1 << 7; // run id does not exist
    uint256 public constant R_BAD_SIDE = 1 << 8; // side must be 1 (model A) or 2 (model B)
    uint256 public constant R_TASK_LABEL = 1 << 9; // task label empty or longer than 64 bytes
    uint256 public constant R_PICK_EXISTS = 1 << 10; // this researcher already has a current pick for this task: supersede it
    uint256 public constant R_NO_PICK = 1 << 11; // pick id does not exist
    uint256 public constant R_NOT_YOURS = 1 << 12; // only the researcher who made the pick may supersede it
    uint256 public constant R_SUPERSEDED = 1 << 13; // the pick was already superseded
    uint256 public constant R_REASON = 1 << 14; // reason must be 3..280 bytes
    uint256 public constant R_SAME_CHOICE = 1 << 15; // the new pick names the same run and side
    uint256 public constant R_SELF_RECHECK = 1 << 16; // the run's author cannot re-check their own run
    uint256 public constant R_ALREADY_RECHECKED = 1 << 17; // one re-check per wallet per run
    uint256 public constant R_RECHECK_FULL = 1 << 18; // MAX_RECHECKS reached for this run

    uint8 public constant FLAG_ACTUAL_COST = 1; // actual costs come from the provider's returned usage
    uint8 public constant FLAG_SAMPLE = 2; // the answers are written samples, not live model output
    uint64 public constant MAX_COST_MICRO_USD = 1_000_000_000; // $1,000 per side: anything above is a typo
    uint32 public constant MAX_RECHECKS = 32;
    uint256 public constant MAX_MODEL_ID = 96;
    uint256 public constant MAX_TASK_LABEL = 64;

    struct RunInput {
        bytes32 reportHash; // keccak256 of the report text exactly as sent
        bytes32 instructionHash; // keccak256 of the instruction text
        bytes32 outputAHash; // keccak256 of model A's answer text
        bytes32 outputBHash;
        uint64 estCostA; // micro-USD, the estimate shown before the run
        uint64 estCostB;
        uint64 actualCostA; // micro-USD, from the provider's usage (0 when FLAG_ACTUAL_COST is not set)
        uint64 actualCostB;
        uint64 tallyA; // ThrevaScore-packed source-check tally
        uint64 tallyB;
        uint8 flags;
    }

    struct Run {
        address author;
        uint64 anchoredAt;
        uint64 chainBlock;
        uint8 flags;
        uint8 verdict; // ThrevaScore.verdict(tallyA, tallyB) at anchoring
        uint32 rechecks;
        uint32 agreeing; // re-checks whose tallies equal the anchored ones
        bytes32 reportHash;
        bytes32 instructionHash;
        bytes32 modelAHash; // keccak256(bytes(modelA))
        bytes32 modelBHash;
        bytes32 outputAHash;
        bytes32 outputBHash;
        uint64 estCostA;
        uint64 estCostB;
        uint64 actualCostA;
        uint64 actualCostB;
        uint64 tallyA;
        uint64 tallyB;
    }

    struct Pick {
        address researcher;
        uint64 at;
        uint64 runId;
        uint8 side; // 1 = model A of the run, 2 = model B
        uint32 previous; // pick this one superseded (0 = first pick for the task)
        uint32 supersededBy; // 0 while current
        bytes32 taskHash; // keccak256(bytes(task label))
        bytes32 modelHash; // the picked model
        bytes32 reasonHash; // keccak256 of the supersede reason (0 for a first pick)
    }

    struct Recheck {
        address checker;
        uint64 at;
        uint64 tallyA;
        uint64 tallyB;
        bytes32 checkerVersion; // hash identifying the checker code that produced the tallies
        bool agrees;
    }

    uint256 public runCount;
    uint256 public pickCount;
    uint256 public recheckCount;
    mapping(uint256 => Run) private _runs;
    mapping(uint256 => Pick) private _picks;
    mapping(uint256 => mapping(uint32 => Recheck)) private _rechecks; // runId => 1..rechecks
    mapping(bytes32 => uint256) public runByKey; // run key => run id (0 = none)
    mapping(address => mapping(bytes32 => uint256)) public currentPick; // researcher => task hash => pick id
    mapping(uint256 => mapping(address => bool)) public rechecked; // runId => checker => done

    /// `run` carries every anchored field (texts' hashes, costs, tallies, flags) exactly as submitted.
    event RunAnchored(
        uint256 indexed runId,
        address indexed author,
        bytes32 indexed reportHash,
        string modelA,
        string modelB,
        RunInput run,
        uint8 verdict,
        uint64 chainBlock
    );
    event PickRecorded(
        uint256 indexed pickId,
        address indexed researcher,
        bytes32 indexed taskHash,
        string task,
        uint256 runId,
        uint8 side,
        bytes32 modelHash,
        bytes32 noteHash
    );
    event PickSuperseded(uint256 indexed oldPickId, uint256 indexed newPickId, address indexed researcher, string reason);
    event RecheckAttached(
        uint256 indexed runId,
        uint32 indexed index,
        address indexed checker,
        uint64 tallyA,
        uint64 tallyB,
        bytes32 checkerVersion,
        bool agrees
    );

    error Refused(uint256 reasons);

    // ------------------------------------------------------------------ writes

    /// Anchor one comparison run. Returns the new run id.
    function anchorRun(RunInput calldata r, string calldata modelA, string calldata modelB) external returns (uint256 runId) {
        uint256 reasons = checkAnchor(r, modelA, modelB);
        if (reasons != 0) revert Refused(reasons);
        runId = ++runCount;
        _store(runId, r, keccak256(bytes(modelA)), keccak256(bytes(modelB)));
        Run storage s = _runs[runId];
        emit RunAnchored(runId, msg.sender, r.reportHash, modelA, modelB, r, s.verdict, s.chainBlock);
    }

    function _store(uint256 runId, RunInput calldata r, bytes32 mA, bytes32 mB) private {
        runByKey[runKey(r, mA, mB)] = runId;
        Run storage s = _runs[runId];
        s.author = msg.sender;
        s.anchoredAt = uint64(block.timestamp);
        s.chainBlock = chainBlock();
        s.flags = r.flags;
        s.verdict = S.verdict(r.tallyA, r.tallyB);
        s.reportHash = r.reportHash;
        s.instructionHash = r.instructionHash;
        s.modelAHash = mA;
        s.modelBHash = mB;
        s.outputAHash = r.outputAHash;
        s.outputBHash = r.outputBHash;
        s.estCostA = r.estCostA;
        s.estCostB = r.estCostB;
        s.actualCostA = r.actualCostA;
        s.actualCostB = r.actualCostB;
        s.tallyA = r.tallyA;
        s.tallyB = r.tallyB;
    }

    /// Record the researcher's preferred model for a task label, pointing at one side of a run.
    function recordPick(uint256 runId, string calldata task, uint8 side, bytes32 noteHash) external returns (uint256 pickId) {
        uint256 reasons = checkPick(msg.sender, runId, task, side);
        if (reasons != 0) revert Refused(reasons);
        bytes32 taskHash = keccak256(bytes(task));
        pickId = _newPick(runId, taskHash, side, 0, bytes32(0));
        emit PickRecorded(pickId, msg.sender, taskHash, task, runId, side, _picks[pickId].modelHash, noteHash);
    }

    /// Replace the caller's current pick with a new one (same task), giving a reason. The old pick stays readable.
    function supersedePick(uint256 pickId, uint256 newRunId, uint8 side, string calldata reason) external returns (uint256 newPickId) {
        uint256 reasons = checkSupersede(msg.sender, pickId, newRunId, side, reason);
        if (reasons != 0) revert Refused(reasons);
        Pick storage old = _picks[pickId];
        bytes32 taskHash = old.taskHash;
        newPickId = _newPick(newRunId, taskHash, side, uint32(pickId), keccak256(bytes(reason)));
        old.supersededBy = uint32(newPickId);
        emit PickSuperseded(pickId, newPickId, msg.sender, reason);
        emit PickRecorded(newPickId, msg.sender, taskHash, "", newRunId, side, _picks[newPickId].modelHash, bytes32(0));
    }

    /// Attach an independent re-check: tallies recomputed by someone other than the run's author.
    function attachRecheck(uint256 runId, uint64 tallyA, uint64 tallyB, bytes32 checkerVersion) external returns (uint32 index) {
        uint256 reasons = checkRecheck(msg.sender, runId, tallyA, tallyB, checkerVersion);
        if (reasons != 0) revert Refused(reasons);
        Run storage run = _runs[runId];
        index = ++run.rechecks;
        bool agrees = tallyA == run.tallyA && tallyB == run.tallyB;
        if (agrees) run.agreeing += 1;
        rechecked[runId][msg.sender] = true;
        recheckCount += 1;
        _rechecks[runId][index] = Recheck(msg.sender, uint64(block.timestamp), tallyA, tallyB, checkerVersion, agrees);
        emit RecheckAttached(runId, index, msg.sender, tallyA, tallyB, checkerVersion, agrees);
    }

    // ------------------------------------------------------------------ checks (the site shows these before signing)

    function checkAnchor(RunInput calldata r, string calldata modelA, string calldata modelB) public view returns (uint256 x) {
        if (
            r.reportHash == bytes32(0) || r.instructionHash == bytes32(0) || r.outputAHash == bytes32(0)
                || r.outputBHash == bytes32(0)
        ) x |= R_ZERO_HASH;
        if (!_printable(bytes(modelA), MAX_MODEL_ID) || !_printable(bytes(modelB), MAX_MODEL_ID)) x |= R_MODEL_ID;
        bytes32 mA = keccak256(bytes(modelA));
        bytes32 mB = keccak256(bytes(modelB));
        if (mA == mB) x |= R_SAME_MODEL;
        if (!S.valid(r.tallyA) || !S.valid(r.tallyB)) x |= R_BAD_TALLY;
        if (r.flags & ~(FLAG_ACTUAL_COST | FLAG_SAMPLE) != 0) x |= R_BAD_FLAGS;
        else if (r.flags & FLAG_SAMPLE != 0 && (r.flags & FLAG_ACTUAL_COST != 0 || r.actualCostA != 0 || r.actualCostB != 0)) {
            x |= R_BAD_FLAGS;
        } else if (r.flags & FLAG_ACTUAL_COST == 0 && (r.actualCostA != 0 || r.actualCostB != 0)) {
            x |= R_BAD_FLAGS;
        }
        if (
            r.estCostA > MAX_COST_MICRO_USD || r.estCostB > MAX_COST_MICRO_USD || r.actualCostA > MAX_COST_MICRO_USD
                || r.actualCostB > MAX_COST_MICRO_USD
        ) x |= R_COST_CAP;
        if (runByKey[runKey(r, mA, mB)] != 0) x |= R_ALREADY_ANCHORED;
    }

    function checkPick(address researcher, uint256 runId, string calldata task, uint8 side) public view returns (uint256 x) {
        if (runId == 0 || runId > runCount) x |= R_NO_RUN;
        if (side != 1 && side != 2) x |= R_BAD_SIDE;
        uint256 n = bytes(task).length;
        if (n == 0 || n > MAX_TASK_LABEL) x |= R_TASK_LABEL;
        else if (currentPick[researcher][keccak256(bytes(task))] != 0) x |= R_PICK_EXISTS;
    }

    function checkSupersede(address researcher, uint256 pickId, uint256 newRunId, uint8 side, string calldata reason)
        public
        view
        returns (uint256 x)
    {
        Pick storage p = _picks[pickId];
        if (pickId == 0 || pickId > pickCount) {
            x |= R_NO_PICK;
        } else {
            if (p.researcher != researcher) x |= R_NOT_YOURS;
            if (p.supersededBy != 0) x |= R_SUPERSEDED;
            if (p.runId == newRunId && p.side == side) x |= R_SAME_CHOICE;
        }
        if (newRunId == 0 || newRunId > runCount) x |= R_NO_RUN;
        if (side != 1 && side != 2) x |= R_BAD_SIDE;
        uint256 n = bytes(reason).length;
        if (n < 3 || n > 280) x |= R_REASON;
    }

    function checkRecheck(address checker, uint256 runId, uint64 tallyA, uint64 tallyB, bytes32 checkerVersion)
        public
        view
        returns (uint256 x)
    {
        if (runId == 0 || runId > runCount) return R_NO_RUN | (checkerVersion == bytes32(0) ? R_ZERO_HASH : 0);
        Run storage run = _runs[runId];
        if (checkerVersion == bytes32(0)) x |= R_ZERO_HASH;
        if (!S.valid(tallyA) || !S.valid(tallyB)) x |= R_BAD_TALLY;
        if (run.author == checker) x |= R_SELF_RECHECK;
        if (rechecked[runId][checker]) x |= R_ALREADY_RECHECKED;
        if (run.rechecks >= MAX_RECHECKS) x |= R_RECHECK_FULL;
    }

    // ------------------------------------------------------------------ reads

    function run(uint256 runId) external view returns (Run memory) {
        return _runs[runId];
    }

    function pick(uint256 pickId) external view returns (Pick memory) {
        return _picks[pickId];
    }

    function recheck(uint256 runId, uint32 index) external view returns (Recheck memory) {
        return _rechecks[runId][index];
    }

    /// Score of each side in basis points and the verdict, recomputed from the stored tallies.
    function scores(uint256 runId) external view returns (uint256 scoreA, uint256 scoreB, uint8 verdict) {
        Run storage r = _runs[runId];
        return (S.scoreBps(r.tallyA), S.scoreBps(r.tallyB), S.verdict(r.tallyA, r.tallyB));
    }

    /// Identity of a run: the same texts and the same ordered pair of models.
    function runKey(RunInput calldata r, bytes32 modelAHash, bytes32 modelBHash) public pure returns (bytes32) {
        return keccak256(abi.encode(r.reportHash, r.instructionHash, modelAHash, modelBHash, r.outputAHash, r.outputBHash));
    }

    /// Robinhood Chain is an Arbitrum Orbit chain: block.number there is the parent chain's number, so ArbSys.arbBlockNumber()
    /// is asked first; where ArbSys does not exist (local tests) block.number is used.
    function chainBlock() public view returns (uint64) {
        (bool ok, bytes memory ret) = address(100).staticcall{gas: 30_000}(abi.encodeWithSelector(0xa3b1b31d));
        if (ok && ret.length == 32) return uint64(abi.decode(ret, (uint256)));
        return uint64(block.number);
    }

    // ------------------------------------------------------------------ internal

    function _newPick(uint256 runId, bytes32 taskHash, uint8 side, uint32 previous, bytes32 reasonHash) private returns (uint256 id) {
        Run storage r = _runs[runId];
        id = ++pickCount;
        _picks[id] = Pick({
            researcher: msg.sender,
            at: uint64(block.timestamp),
            runId: uint64(runId),
            side: side,
            previous: previous,
            supersededBy: 0,
            taskHash: taskHash,
            modelHash: side == 1 ? r.modelAHash : r.modelBHash,
            reasonHash: reasonHash
        });
        currentPick[msg.sender][taskHash] = id;
    }

    /// 1..max bytes, each printable ASCII (0x21..0x7e: no spaces, no control or bidi characters).
    function _printable(bytes calldata s, uint256 max) private pure returns (bool) {
        uint256 n = s.length;
        if (n == 0 || n > max) return false;
        for (uint256 i; i < n; ++i) {
            uint8 c = uint8(s[i]);
            if (c < 0x21 || c > 0x7e) return false;
        }
        return true;
    }
}
