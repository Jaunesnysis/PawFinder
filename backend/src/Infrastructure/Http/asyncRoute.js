// Bendras async maršrutų klaidų apdorojimas (pakeičia 12 vienodų try/catch blokų).
//
// Taisyklė:
//   - klaida su `status` (AppError arba { status, message } iš kitų modulių)
//     -> tas statusas ir klaidos pranešimas;
//   - bet kuri kita klaida -> 500 ir maršruto `fallbackMessage`
//     (vidinis pranešimas klientui nesiunčiamas, jis tik užrašomas į logą).
//   - `exposeMessage: true` – senesnis elgesys kai kuriuose maršrutuose, kai klientui
//     siunčiamas ir nežinomos klaidos pranešimas. Paliekama tik dėl suderinamumo.

const clientMessage = (error, options) => {
  const canShow = options.exposeMessage || Boolean(error.status);
  return (canShow && error.message) || options.fallbackMessage;
};

const errorResponse = (thrown, options) => {
  const error = thrown ?? {}; // `throw undefined` / `throw null` atveju
  return {
    status: error.status || 500,
    body: { error: clientMessage(error, options) },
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
