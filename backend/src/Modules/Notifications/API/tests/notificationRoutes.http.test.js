// Charakterizacijos testai /api/notifications (parašyti prieš pertvarkymą).
jest.mock("../../Application/notificationService");
jest.mock("../../../../Infrastructure/Middleware/authMiddleware", () => (req, res, next) => {
  req.user = { id: 42, role: "volunteer" };
  next();
});

const express = require("express");
const request = require("supertest");
const notificationService = require("../../Application/notificationService");
const notificationRoutes = require("../notificationRoutes");

const app = express();
app.use(express.json());
app.use("/api/notifications", notificationRoutes);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => console.error.mockRestore());

test("GET / – prisijungusio vartotojo pranešimai", async () => {
  notificationService.getNotifications.mockResolvedValue([{ id: 1 }]);
  const res = await request(app).get("/api/notifications");
  expect(res.status).toBe(200);
  expect(res.body).toEqual([{ id: 1 }]);
  expect(notificationService.getNotifications).toHaveBeenCalledWith(42);
});

test("GET / – klaida -> 500 'Serverio klaida.'", async () => {
  notificationService.getNotifications.mockRejectedValue(new Error("db"));
  const res = await request(app).get("/api/notifications");
  expect(res.status).toBe(500);
  expect(res.body).toEqual({ error: "Serverio klaida." });
});

test("PUT /:id/read – pažymi perskaitytu", async () => {
  notificationService.markNotificationAsRead.mockResolvedValue({ id: 3, is_read: true });
  const res = await request(app).put("/api/notifications/3/read");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ id: 3, is_read: true });
  expect(notificationService.markNotificationAsRead).toHaveBeenCalledWith(3);
});

test("PUT /:id/read – nerastas -> 404", async () => {
  notificationService.markNotificationAsRead.mockResolvedValue(null);
  const res = await request(app).put("/api/notifications/3/read");
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: "Pranešimas nerastas." });
});

test("PUT /:id/read – klaida -> 500", async () => {
  notificationService.markNotificationAsRead.mockRejectedValue(new Error("db"));
  const res = await request(app).put("/api/notifications/3/read");
  expect(res.status).toBe(500);
  expect(res.body).toEqual({ error: "Serverio klaida." });
});
