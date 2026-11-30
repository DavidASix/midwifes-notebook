import {
  buildClientInsert,
  buildClientUpdate,
  clientToFormValues,
  type ClientFormValues,
} from "../client-form";
import type { ClientRecord } from "@/db/schema";
import { fromIsoDate, toIsoDate } from "../dates";

const today = new Date(2026, 6, 22, 12);

function validValues(
  overrides: Partial<ClientFormValues> = {},
): ClientFormValues {
  return {
    firstName: "Amina",
    lastName: "Yusuf",
    ...overrides,
  };
}

describe("buildClientInsert", () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(today);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it("rejects a record without both required names", () => {
    const result = buildClientInsert(
      validValues({ firstName: " ", lastName: undefined }),
    );

    expect(result).toEqual({
      success: false,
      errors: {
        firstName: "First name is required.",
        lastName: "Last name is required.",
      },
    });
  });

  it("trims required names without normalizing optional text", () => {
    const result = buildClientInsert(
      validValues({
        firstName: "  Amina ",
        lastName: " Yusuf  ",
        middleName: "   ",
        address: "  72 Willow Street  ",
        partnerName: "",
      }),
    );

    expect(result).toEqual({
      success: true,
      counts: { gravida: 0, parity: 0 },
      data: expect.objectContaining({
        firstName: "Amina",
        lastName: "Yusuf",
        middleName: "   ",
        address: "  72 Willow Street  ",
        partnerName: "",
      }),
    });
  });

  it.each([buildClientInsert, buildClientUpdate])(
    "keeps validated counts separate from client columns",
    (build) => {
      const result = build(validValues({ gravida: 3, parity: 2 }));
      expect(result).toMatchObject({
        success: true,
        counts: { gravida: 3, parity: 2 },
      });
      if (!result.success) throw new Error("Expected valid input");
      expect(result.data).not.toHaveProperty("gravida");
      expect(result.data).not.toHaveProperty("parity");
    },
  );

  it("maps every constrained clinical choice without inventing defaults", () => {
    const result = buildClientInsert(
      validValues({
        bloodType: "AB-",
        rhStatus: "-",
        gbsStatus: "+",
        partnerBloodType: "O+",
      }),
    );

    expect(result).toEqual({
      success: true,
      counts: { gravida: 0, parity: 0 },
      data: expect.objectContaining({
        bloodType: "AB-",
        rhStatus: "-",
        gbsStatus: "+",
        partnerBloodType: "O+",
      }),
    });
  });

  it("rejects age alongside a birth date so the two sources cannot conflict", () => {
    const result = buildClientInsert(
      validValues({ dateOfBirth: "1990-03-24", age: 36 }),
    );

    expect(result).toEqual({
      success: false,
      errors: { age: "Use either date of birth or age, not both." },
    });
  });

  it("rejects a future date of birth", () => {
    const result = buildClientInsert(
      validValues({ dateOfBirth: "2026-07-23" }),
    );

    expect(result).toEqual({
      success: false,
      errors: { dateOfBirth: "Date of birth cannot be in the future." },
    });
  });

  it("rejects malformed client dates with field-specific errors", () => {
    const result = buildClientInsert(
      validValues({
        dateOfBirth: "not-a-date",
      }),
    );

    expect(result).toEqual({
      success: false,
      errors: {
        dateOfBirth: "Enter a valid date.",
      },
    });
  });

  it("rejects non-whole numeric values", () => {
    const result = buildClientInsert(validValues({ age: 2.5 }));

    expect(result).toEqual({
      success: false,
      errors: {
        age: expect.any(String),
      },
    });
  });

  it("rejects zero and negative integers for optional numeric fields", () => {
    const result = buildClientInsert(validValues({ age: 0 }));

    expect(result).toEqual({
      success: false,
      errors: {
        age: expect.any(String),
      },
    });
  });
});

describe("client edit conversion", () => {
  const client: ClientRecord = {
    id: 7,
    firstName: "Amina",
    lastName: "Yusuf",
    middleName: null,
    preferredName: "Mina",
    address: null,
    primaryPhone: "555-0100",
    dateOfBirth: null,
    age: 32,

    bloodType: "O+",
    rhStatus: "+",
    gbsStatus: null,

    riskFactors: null,
    partnerName: null,
    partnerRelationship: null,
    partnerPhone: null,
    partnerBloodType: null,
    isActive: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
    deletedAt: null,
  };

  it("populates every editable field without exposing non-form lifecycle fields", () => {
    expect(clientToFormValues(client)).toEqual({
      firstName: "Amina",
      lastName: "Yusuf",
      middleName: undefined,
      preferredName: "Mina",
      address: undefined,
      primaryPhone: "555-0100",
      dateOfBirth: undefined,
      age: 32,

      bloodType: "O+",
      rhStatus: "+",
      gbsStatus: undefined,
      riskFactors: undefined,
      partnerName: undefined,
      partnerRelationship: undefined,
      partnerPhone: undefined,
      partnerBloodType: undefined,
    });
  });

  it("writes cleared optional values as null while preserving valid form values", () => {
    const values = clientToFormValues(client);
    values.preferredName = undefined;
    const result = buildClientUpdate(values);

    expect(result).toEqual({
      success: true,
      counts: { gravida: 0, parity: 0 },
      data: expect.objectContaining({
        firstName: "Amina",
        lastName: "Yusuf",
        preferredName: null,
        middleName: null,
        gbsStatus: null,
        age: 32,
      }),
    });
    if (result.success) {
      expect(result.data).not.toHaveProperty("actualDeliveryDate");
      expect(result.data).not.toHaveProperty("isActive");
    }
  });
});

describe("calendar date conversion", () => {
  it("round-trips a local calendar date without crossing a UTC boundary", () => {
    const localDate = fromIsoDate("2026-03-08");
    expect(localDate.getHours()).toBe(12);
    expect(toIsoDate(localDate)).toBe("2026-03-08");
  });
});
