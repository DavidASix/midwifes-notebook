import {
  createClientWithHistory,
  PregnancyCountError,
} from "../client-history";

jest.mock("@/db", () => ({}));

it("rejects excessive initial history before opening a transaction", async () => {
  await expect(
    createClientWithHistory(
      { firstName: "Amina", lastName: "Yusuf" },
      { gravida: 1000, parity: 0 },
    ),
  ).rejects.toThrow(PregnancyCountError);
});
