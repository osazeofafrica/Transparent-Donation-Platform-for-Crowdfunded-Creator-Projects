# 🎭 Transparent Donation Platform for Crowdfunded Creator Projects

Welcome to a decentralized, transparent crowdfunding platform built on the Stacks blockchain using Clarity smart contracts! This platform empowers creators to raise funds for their projects while ensuring donors can track every penny with full transparency.

## ✨ Features
- 🖌 **Project Creation**: Creators can launch crowdfunding projects with clear descriptions and funding goals.
- 💸 **Secure Donations**: Donors contribute STX (Stacks' native token) to projects with immutable transaction records.
- 📊 **Milestone Tracking**: Creators define project milestones, and funds are released only when milestones are verified.
- 🔍 **Transparency**: All transactions and fund usage are publicly verifiable on the blockchain.
- 🗳 **Donor Voting**: Donors can vote on key project decisions, like approving milestones.
- 🔄 **Refund Mechanism**: If a project fails to meet milestones, donors can request refunds.
- 🛡 **Dispute Resolution**: A decentralized arbitration system resolves conflicts between creators and donors.

## 🛠 How It Works

### For Creators
1. Deploy a new project using the `project-registry` contract, providing:
   - Project title, description, and funding goal (in STX).
   - A list of milestones with deadlines and descriptions.
2. Promote your project to attract donors.
3. Submit proof of milestone completion to the `milestone-verification` contract.
4. Receive funds from the `fund-escrow` contract once milestones are approved by donors or arbitrators.

### For Donors
1. Browse active projects using the `project-registry` contract.
2. Donate STX to a project via the `donation` contract.
3. Track fund usage and project progress through the `fund-tracking` contract.
4. Vote on milestone approvals using the `donor-voting` contract.
5. Request a refund via the `refund` contract if a project fails to deliver.

### For Arbitrators
1. Register as an arbitrator in the `arbitrator-registry` contract.
2. Resolve disputes submitted to the `dispute-resolution` contract by reviewing evidence from creators and donors.
3. Approve or reject fund releases or refunds.
