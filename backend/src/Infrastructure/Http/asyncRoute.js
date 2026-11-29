// Bendras async maršrutų klaidų apdorojimas (pakeičia 12 vienodų try/catch blokų).
//
// Taisyklė:
//   - klaida su `status` (AppError arba { status, message } iš kitų modulių)
//     -> tas statusas ir klaidos pranešimas;
//   - bet kuri kita klaida -> 500 ir maršruto `fallbackMessage`
//     (vidinis pranešimas klientui nesiunčiamas, jis tik užrašomas į logą).
//   - `exposeMessage: true` – senesnis elgesys kai kuriuose maršrutuose, kai klientui
//     siunčiamas ir nežinomos klaidos pranešimas. Paliekama tik dėl suderinamumo.

const errorResponse = (error, { fallbackMessage, exposeMessage = false }) => {
  const status = error?.status || 500;
  const showMessage = Boolean(error?.status) || exposeMessage;
  return {
    status,
    body: { error: (showMessage && error?.message) || fallbackMessage },
  };
};

const asyncRoute =
  (handler, options = {}) =>
  async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      console.error(options.logLabel ?? "API klaida:", error);
      const { status, body } = errorResponse(error, options);
      res.status(status).json(body);
    }
  };

module.exports = { asyncRoute, errorResponse };
