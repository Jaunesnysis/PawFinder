// Programos klaidos su HTTP statusu. Servisai meta šias klaidas, o API sluoksnis
// pagal `status` parenka atsakymą – nereikia ieškoti teksto klaidos pranešime.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(404, message);
  }
}

class ValidationError extends AppError {
  constructor(message) {
    super(400, message);
  }
}

module.exports = { AppError, NotFoundError, ValidationError };
