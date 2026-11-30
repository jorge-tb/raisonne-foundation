// SPDX-License-Identifier: MIT
pragma solidity ^0.8.36;

import {Script} from "forge-std/Script.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {DeploymentRecord, Deployment} from "./libs/DeploymentRecord.sol";

/**
 * @dev Casts a vote on an active proposal with the caller's delegated voting power. Support is 0
 * Against, 1 For, 2 Abstain. Voting power is read at the proposal's snapshot, so tokens acquired
 * afterwards do not count.
 */
contract Vote is Script {
    function run() public {
        // Read deployment.
        Deployment memory d = DeploymentRecord.read(block.chainid);

        // Load environment variables.
        uint256 proposalId = vmSafe.envUint("PROPOSAL_ID");
        uint256 support = vmSafe.envUint("VOTE_SUPPORT");

        // Validate environment variables.
        require(proposalId != 0, "invalid proposal identifier");
        require(support <= 2, "invalid vote support");

        // Pre-validate on-chain state.
        require(d.governor.state(proposalId) == IGovernor.ProposalState.Active, "invalid proposal state");
        uint256 weight = d.token.getPastVotes(msg.sender, d.governor.proposalSnapshot(proposalId));
        (uint256 againstBefore, uint256 forBefore, uint256 abstainBefore) = d.governor.proposalVotes(proposalId);
        require(weight > 0, "caller has no voting power at snapshot");
        require(!d.governor.hasVoted(proposalId, msg.sender), "caller already voted");

        vmSafe.startBroadcast();
        // Cast the vote.
        // casting to 'uint8' is safe because support <= 2 is required above
        // forge-lint: disable-next-line(unsafe-typecast)
        d.governor.castVote(proposalId, uint8(support));
        vmSafe.stopBroadcast();

        // Post-validate on-chain state
        require(d.governor.hasVoted(proposalId, msg.sender), "caller has not voted");
        (uint256 againstAfter, uint256 forAfter, uint256 abstainAfter) = d.governor.proposalVotes(proposalId);
        uint256[3] memory before_ = [againstBefore, forBefore, abstainBefore];
        uint256[3] memory after_ = [againstAfter, forAfter, abstainAfter];
        require(after_[support] == before_[support] + weight, "tally did not increase by caller weight");
    }
}
