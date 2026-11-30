// SPDX-License-Identifier: MIT
pragma solidity ^0.8.36;

import {Script} from "forge-std/Script.sol";
import {console} from "forge-std/console.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {DeploymentRecord, Deployment} from "./libs/DeploymentRecord.sol";
import {ProposalRecord} from "./libs/ProposalRecord.sol";
import {FundTreasury} from "@raisonne/FundTreasury.sol";

/**
 * @dev Submits a pay proposal to the governor which pays certain amount to the specified receiver.
 * The caller must hold at least the proposal threshold in voting power. Logs the proposal id, which later steps need.
 */
contract ProposePay is Script {
    function run() public {
        // Read deployment.
        Deployment memory d = DeploymentRecord.read(block.chainid);

        // Load environment variables.
        address receiver = vmSafe.envAddress("PAY_RECEIVER");
        uint256 amount = vmSafe.envUint("PAY_AMOUNT");
        string memory reason = vmSafe.envString("PAY_REASON");
        string memory description = vmSafe.envString("PAY_DESCRIPTION");

        // Validate environment variables.
        require(receiver != address(0), "invalid receiver");
        require(amount > 0, "invalid amount");
        require(amount <= address(d.treasuryProxy).balance, "not enough balance");

        vmSafe.startBroadcast();
        // Create the proposal.
        uint256 proposalId = _createProposal(d, receiver, amount, reason, description);
        vmSafe.stopBroadcast();

        IGovernor.ProposalState state = d.governor.state(proposalId);

        // Logs
        /// @dev PROPOSAL_ID stdout message is consumed by demo.sh.
        console.log("PROPOSAL_ID=%s", vmSafe.toString(proposalId));
        console.log("proposal state: %s", vmSafe.toString(uint8(state)));

        // Post-validation on-chain state.
        require(state == IGovernor.ProposalState.Pending, "invalid proposal state");
    }

    function _createProposal(
        Deployment memory d,
        address receiver,
        uint256 amount,
        string memory reason,
        string memory description
    ) private returns (uint256 proposalId) {
        address[] memory targets = new address[](1);
        uint256[] memory values = new uint256[](1);
        bytes[] memory calldatas = new bytes[](1);

        targets[0] = address(d.treasuryProxy);
        calldatas[0] = abi.encodeCall(FundTreasury.pay, (receiver, amount, reason));

        proposalId = d.governor.propose(targets, values, calldatas, description);

        ProposalRecord.write(block.chainid, proposalId, targets, values, calldatas, description);
    }
}
