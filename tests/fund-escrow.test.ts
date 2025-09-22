 
import { describe, it, expect, beforeEach } from "vitest";
import { uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PROJECT_ID = 101;
const ERR_INVALID_AMOUNT = 102;
const ERR_ESCROW_NOT_ACTIVE = 103;
const ERR_INSUFFICIENT_FUNDS = 104;
const ERR_ESCROW_ALREADY_EXISTS = 106;
const ERR_ESCROW_NOT_FOUND = 107;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_RELEASE_PERCENT = 110;
const ERR_INVALID_REFUND_PERCENT = 111;
const ERR_MAX_ESCROWS_EXCEEDED = 114;
const ERR_INVALID_ESCROW_TYPE = 115;
const ERR_INVALID_LOCK_PERIOD = 116;
const ERR_INVALID_GRACE_PERIOD = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_CURRENCY = 119;
const ERR_INVALID_UPDATE_PARAM = 113;

interface Escrow {
	projectId: number;
	totalFunds: number;
	releasedFunds: number;
	active: boolean;
	creator: string;
	escrowType: string;
	lockPeriod: number;
	gracePeriod: number;
	location: string;
	currency: string;
	status: boolean;
	minRelease: number;
	maxRelease: number;
}

interface EscrowUpdate {
	updateTotalFunds: number;
	updateReleasedFunds: number;
	updateTimestamp: number;
	updater: string;
}

interface Result<T> {
	ok: boolean;
	value: T;
}

class EscrowMock {
	state: {
		nextEscrowId: number;
		maxEscrows: number;
		creationFee: number;
		authorityContract: string | null;
		escrows: Map<number, Escrow>;
		escrowUpdates: Map<number, EscrowUpdate>;
		escrowsByProject: Map<number, number>;
	} = {
		nextEscrowId: 0,
		maxEscrows: 1000,
		creationFee: 1000,
		authorityContract: null,
		escrows: new Map(),
		escrowUpdates: new Map(),
		escrowsByProject: new Map(),
	};
	blockHeight: number = 0;
	caller: string = "ST1TEST";
	authorities: Set<string> = new Set(["ST1TEST"]);
	stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];
	contractBalance: number = 0;

	constructor() {
		this.reset();
	}

	reset() {
		this.state = {
			nextEscrowId: 0,
			maxEscrows: 1000,
			creationFee: 1000,
			authorityContract: null,
			escrows: new Map(),
			escrowUpdates: new Map(),
			escrowsByProject: new Map(),
		};
		this.blockHeight = 0;
		this.caller = "ST1TEST";
		this.authorities = new Set(["ST1TEST"]);
		this.stxTransfers = [];
		this.contractBalance = 0;
	}

	setAuthorityContract(contractPrincipal: string): Result<boolean> {
		if (contractPrincipal === "SP000000000000000000002Q6VF78") {
			return { ok: false, value: false };
		}
		if (this.state.authorityContract !== null) {
			return { ok: false, value: false };
		}
		this.state.authorityContract = contractPrincipal;
		return { ok: true, value: true };
	}

	setCreationFee(newFee: number): Result<boolean> {
		if (!this.state.authorityContract) return { ok: false, value: false };
		this.state.creationFee = newFee;
		return { ok: true, value: true };
	}

	createEscrow(
		projectId: number,
		escrowType: string,
		lockPeriod: number,
		gracePeriod: number,
		location: string,
		currency: string,
		minRelease: number,
		maxRelease: number
	): Result<number> {
		if (this.state.nextEscrowId >= this.state.maxEscrows)
			return { ok: false, value: ERR_MAX_ESCROWS_EXCEEDED };
		if (projectId <= 0) return { ok: false, value: ERR_INVALID_PROJECT_ID };
		if (!["crowdfund", "donation", "grant"].includes(escrowType))
			return { ok: false, value: ERR_INVALID_ESCROW_TYPE };
		if (lockPeriod <= 0) return { ok: false, value: ERR_INVALID_LOCK_PERIOD };
		if (gracePeriod > 30) return { ok: false, value: ERR_INVALID_GRACE_PERIOD };
		if (!location || location.length > 100)
			return { ok: false, value: ERR_INVALID_LOCATION };
		if (!["STX", "USD", "BTC"].includes(currency))
			return { ok: false, value: ERR_INVALID_CURRENCY };
		if (minRelease <= 0)
			return { ok: false, value: ERR_INVALID_RELEASE_PERCENT };
		if (maxRelease <= 0)
			return { ok: false, value: ERR_INVALID_RELEASE_PERCENT };
		if (this.state.escrowsByProject.has(projectId))
			return { ok: false, value: ERR_ESCROW_ALREADY_EXISTS };
		if (!this.state.authorityContract)
			return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
		this.stxTransfers.push({
			amount: this.state.creationFee,
			from: this.caller,
			to: this.state.authorityContract,
		});
		const id = this.state.nextEscrowId;
		const escrow: Escrow = {
			projectId,
			totalFunds: 0,
			releasedFunds: 0,
			active: true,
			creator: this.caller,
			escrowType,
			lockPeriod,
			gracePeriod,
			location,
			currency,
			status: true,
			minRelease,
			maxRelease,
		};
		this.state.escrows.set(id, escrow);
		this.state.escrowsByProject.set(projectId, id);
		this.state.nextEscrowId++;
		return { ok: true, value: id };
	}

	getEscrow(id: number): Escrow | null {
		return this.state.escrows.get(id) || null;
	}

	addFunds(escrowId: number, amount: number): Result<boolean> {
		const escrow = this.state.escrows.get(escrowId);
		if (!escrow) return { ok: false, value: false };
		if (amount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
		if (!escrow.active) return { ok: false, value: ERR_ESCROW_NOT_ACTIVE };
		this.contractBalance += amount;
		this.stxTransfers.push({ amount, from: this.caller, to: null });
		const updated: Escrow = {
			...escrow,
			totalFunds: escrow.totalFunds + amount,
		};
		this.state.escrows.set(escrowId, updated);
		return { ok: true, value: true };
	}

	releaseFunds(escrowId: number, percent: number): Result<boolean> {
		const escrow = this.state.escrows.get(escrowId);
		if (!escrow) return { ok: false, value: false };
		if (escrow.creator !== this.caller)
			return { ok: false, value: ERR_NOT_AUTHORIZED };
		if (percent <= 0 || percent > 100)
			return { ok: false, value: ERR_INVALID_RELEASE_PERCENT };
		if (!escrow.active) return { ok: false, value: ERR_ESCROW_NOT_ACTIVE };
		const releaseAmount = Math.floor((escrow.totalFunds * percent) / 100);
		if (escrow.totalFunds < releaseAmount)
			return { ok: false, value: ERR_INSUFFICIENT_FUNDS };
		this.stxTransfers.push({
			amount: releaseAmount,
			from: null,
			to: escrow.creator,
		});
		this.contractBalance -= releaseAmount;
		const updated: Escrow = {
			...escrow,
			releasedFunds: escrow.releasedFunds + releaseAmount,
			totalFunds: escrow.totalFunds - releaseAmount,
		};
		this.state.escrows.set(escrowId, updated);
		this.state.escrowUpdates.set(escrowId, {
			updateTotalFunds: updated.totalFunds,
			updateReleasedFunds: updated.releasedFunds,
			updateTimestamp: this.blockHeight,
			updater: this.caller,
		});
		return { ok: true, value: true };
	}

	requestRefund(escrowId: number, percent: number): Result<boolean> {
		const escrow = this.state.escrows.get(escrowId);
		if (!escrow) return { ok: false, value: false };
		if (percent <= 0 || percent > 100)
			return { ok: false, value: ERR_INVALID_REFUND_PERCENT };
		if (escrow.active) return { ok: false, value: ERR_ESCROW_NOT_ACTIVE };
		const refundAmount = Math.floor((escrow.totalFunds * percent) / 100);
		if (escrow.totalFunds < refundAmount)
			return { ok: false, value: ERR_INSUFFICIENT_FUNDS };
		this.stxTransfers.push({
			amount: refundAmount,
			from: null,
			to: this.caller,
		});
		this.contractBalance -= refundAmount;
		const updated: Escrow = {
			...escrow,
			totalFunds: escrow.totalFunds - refundAmount,
		};
		this.state.escrows.set(escrowId, updated);
		return { ok: true, value: true };
	}

	deactivateEscrow(escrowId: number): Result<boolean> {
		const escrow = this.state.escrows.get(escrowId);
		if (!escrow) return { ok: false, value: false };
		if (escrow.creator !== this.caller)
			return { ok: false, value: ERR_NOT_AUTHORIZED };
		if (!escrow.active) return { ok: false, value: ERR_ESCROW_NOT_ACTIVE };
		const updated: Escrow = {
			...escrow,
			active: false,
		};
		this.state.escrows.set(escrowId, updated);
		return { ok: true, value: true };
	}

	getEscrowCount(): Result<number> {
		return { ok: true, value: this.state.nextEscrowId };
	}

	checkEscrowExistence(projectId: number): Result<boolean> {
		return { ok: true, value: this.state.escrowsByProject.has(projectId) };
	}
}

describe("EscrowMock", () => {
	let contract: EscrowMock;
	beforeEach(() => {
		contract = new EscrowMock();
		contract.reset();
	});

	it("creates an escrow successfully", () => {
		contract.setAuthorityContract("ST2TEST");
		const result = contract.createEscrow(
			1,
			"crowdfund",
			30,
			7,
			"VillageX",
			"STX",
			10,
			100
		);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(0);
		const escrow = contract.getEscrow(0);
		expect(escrow?.projectId).toBe(1);
		expect(escrow?.totalFunds).toBe(0);
		expect(escrow?.releasedFunds).toBe(0);
		expect(escrow?.active).toBe(true);
		expect(escrow?.escrowType).toBe("crowdfund");
		expect(escrow?.lockPeriod).toBe(30);
		expect(escrow?.gracePeriod).toBe(7);
		expect(escrow?.location).toBe("VillageX");
		expect(escrow?.currency).toBe("STX");
		expect(escrow?.minRelease).toBe(10);
		expect(escrow?.maxRelease).toBe(100);
		expect(contract.stxTransfers).toEqual([
			{ amount: 1000, from: "ST1TEST", to: "ST2TEST" },
		]);
	});

	it("rejects duplicate escrow for project", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.createEscrow(
			1,
			"donation",
			60,
			14,
			"CityY",
			"USD",
			20,
			200
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_ESCROW_ALREADY_EXISTS);
	});

	it("rejects escrow creation without authority contract", () => {
		const result = contract.createEscrow(
			1,
			"crowdfund",
			30,
			7,
			"VillageX",
			"STX",
			10,
			100
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
	});

	it("rejects invalid project id", () => {
		contract.setAuthorityContract("ST2TEST");
		const result = contract.createEscrow(
			0,
			"crowdfund",
			30,
			7,
			"VillageX",
			"STX",
			10,
			100
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_INVALID_PROJECT_ID);
	});

	it("rejects invalid escrow type", () => {
		contract.setAuthorityContract("ST2TEST");
		const result = contract.createEscrow(
			1,
			"invalid",
			30,
			7,
			"VillageX",
			"STX",
			10,
			100
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_INVALID_ESCROW_TYPE);
	});

	it("adds funds successfully", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.addFunds(0, 500);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		const escrow = contract.getEscrow(0);
		expect(escrow?.totalFunds).toBe(500);
		expect(contract.contractBalance).toBe(500);
	});

	it("rejects adding funds to non-existent escrow", () => {
		contract.setAuthorityContract("ST2TEST");
		const result = contract.addFunds(99, 500);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(false);
	});

	it("rejects adding invalid amount", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.addFunds(0, 0);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_INVALID_AMOUNT);
	});

	it("releases funds successfully", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.addFunds(0, 1000);
		const result = contract.releaseFunds(0, 50);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		const escrow = contract.getEscrow(0);
		expect(escrow?.totalFunds).toBe(500);
		expect(escrow?.releasedFunds).toBe(500);
		const update = contract.state.escrowUpdates.get(0);
		expect(update?.updateTotalFunds).toBe(500);
		expect(update?.updateReleasedFunds).toBe(500);
		expect(contract.contractBalance).toBe(500);
	});

	it("rejects release by non-creator", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.addFunds(0, 1000);
		contract.caller = "ST3FAKE";
		const result = contract.releaseFunds(0, 50);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_NOT_AUTHORIZED);
	});

	it("rejects invalid release percent", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.addFunds(0, 1000);
		const result = contract.releaseFunds(0, 101);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_INVALID_RELEASE_PERCENT);
	});

	it("requests refund successfully", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.addFunds(0, 1000);
		contract.deactivateEscrow(0);
		const result = contract.requestRefund(0, 100);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		const escrow = contract.getEscrow(0);
		expect(escrow?.totalFunds).toBe(0);
		expect(contract.contractBalance).toBe(0);
	});

	it("rejects refund when active", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.addFunds(0, 1000);
		const result = contract.requestRefund(0, 100);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_ESCROW_NOT_ACTIVE);
	});

	it("deactivates escrow successfully", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.deactivateEscrow(0);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		const escrow = contract.getEscrow(0);
		expect(escrow?.active).toBe(false);
	});

	it("rejects deactivate by non-creator", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.caller = "ST3FAKE";
		const result = contract.deactivateEscrow(0);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_NOT_AUTHORIZED);
	});

	it("returns correct escrow count", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		contract.createEscrow(2, "donation", 60, 14, "CityY", "USD", 20, 200);
		const result = contract.getEscrowCount();
		expect(result.ok).toBe(true);
		expect(result.value).toBe(2);
	});

	it("checks escrow existence correctly", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.checkEscrowExistence(1);
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		const result2 = contract.checkEscrowExistence(99);
		expect(result2.ok).toBe(true);
		expect(result2.value).toBe(false);
	});

	it("parses escrow parameters with Clarity types", () => {
		const pid = uintCV(1);
		const lockPeriod = uintCV(30);
		expect(pid.value).toEqual(BigInt(1));
		expect(lockPeriod.value).toEqual(BigInt(30));
	});

	it("rejects escrow creation with max escrows exceeded", () => {
		contract.setAuthorityContract("ST2TEST");
		contract.state.maxEscrows = 1;
		contract.createEscrow(1, "crowdfund", 30, 7, "VillageX", "STX", 10, 100);
		const result = contract.createEscrow(
			2,
			"donation",
			60,
			14,
			"CityY",
			"USD",
			20,
			200
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(ERR_MAX_ESCROWS_EXCEEDED);
	});

	it("sets authority contract successfully", () => {
		const result = contract.setAuthorityContract("ST2TEST");
		expect(result.ok).toBe(true);
		expect(result.value).toBe(true);
		expect(contract.state.authorityContract).toBe("ST2TEST");
	});

	it("rejects invalid authority contract", () => {
		const result = contract.setAuthorityContract(
			"SP000000000000000000002Q6VF78"
		);
		expect(result.ok).toBe(false);
		expect(result.value).toBe(false);
	});
});