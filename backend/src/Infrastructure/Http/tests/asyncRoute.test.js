const { asyncRoute, errorResponse } = require("../asyncRoute");
const { AppError, NotFoundError, ValidationError } = require("../../Errors/errors");

const mockRes = () => {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
};

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => console.error.mockRestore());

describe("errorResponse", () => {
  test("AppError -> jo statusas ir pranešimas", () => {
    expect(errorResponse(new NotFoundError("nėra"), { fallbackMessage: "x" })).toEqual({
      status: 404,
      body: { error: "nėra" },
    });
    expect(errorResponse(new ValidationError("blogai"), {}).status).toBe(400);
    expect(errorResponse(new AppError(409, "konfliktas"), {}).status).toBe(409);
  });

  test("paprastas objektas { status, message } iš kitų modulių", () => {
    expect(errorResponse({ status: 409, message: "taken" }, { fallbackMessage: "x" })).toEqual({
      status: 409,
      body: { error: "taken" },
    });
  });

  test("statusas be pranešimo -> fallback", () => {
    expect(errorResponse({ status: 400 }, { fallbackMessage: "fb" }).body).toEqual({ error: "fb" });
  });

  test("nežinoma klaida -> 500 ir fallback, vidinis tekstas neatskleidžiamas", () => {
    expect(errorResponse(new Error("SQL secret"), { fallbackMessage: "fb" })).toEqual({
      status: 500,
      body: { error: "fb" },
    });
  });

  test("exposeMessage -> 500 ir klaidos tekstas (senas elgesys)", () => {
    expect(errorResponse(new Error("SQL secret"), { fallbackMessage: "fb", exposeMessage: true }).body).toEqual({
      error: "SQL secret",
    });
  });

  test("undefined / null klaida", () => {
    expect(errorResponse(undefined, { fallbackMessage: "fb" })).toEqual({ status: 500, body: { error: "fb" } });
  });
});

describe("asyncRoute", () => {
  test("sėkmė – handler gauna req, res, next; klaidos neapdorojamos", async () => {
    const handler = jest.fn(async (req, res) => res.json({ ok: true }));
    const res = mockRes();
    const next = jest.fn();
    await asyncRoute(handler)({ a: 1 }, res, next);
    expect(handler).toHaveBeenCalledWith({ a: 1 }, res, next);
    expect(res.json).toHaveBeenCalledWith({ ok: true });
    expect(res.status).not.toHaveBeenCalled();
  });

  test("klaida – užrašoma į logą su žyme ir išsiunčiamas atsakymas", async () => {
    const res = mockRes();
    const error = new Error("boom");
    await asyncRoute(
      async () => {
        throw error;
      },
      { logLabel: "Žymė:", fallbackMessage: "fb" },
    )({}, res, jest.fn());
    expect(console.error).toHaveBeenCalledWith("Žymė:", error);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "fb" });
  });

  test("be nustatymų naudojama numatytoji log žymė", async () => {
    const res = mockRes();
    await asyncRoute(async () => {
      throw new NotFoundError("nėra");
    })({}, res, jest.fn());
    expect(console.error).toHaveBeenCalledWith("API klaida:", expect.any(NotFoundError));
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
