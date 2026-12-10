"""StockSense Standardized Error Format & Exception Handlers.

Enforces:
{"error": {"code": "...", "message": "...", "details": [...], "request_id": "..."}}
"""

import uuid
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ErrorDetail(BaseModel):
    field: Optional[str] = None
    message: str


class ErrorBody(BaseModel):
    code: str
    message: str
    details: List[ErrorDetail] = []
    request_id: Optional[str] = None


class ErrorResponse(BaseModel):
    error: ErrorBody


class StockSenseException(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: Optional[List[Dict[str, Any]]] = None
    ):
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or []
        super().__init__(message)


class NotFoundException(StockSenseException):
    def __init__(self, message: str = "Resource not found"):
        super().__init__(
            code="NOT_FOUND",
            message=message,
            status_code=status.HTTP_404_NOT_FOUND
        )


class ForbiddenException(StockSenseException):
    def __init__(self, message: str = "Access forbidden for this role"):
        super().__init__(
            code="FORBIDDEN",
            message=message,
            status_code=status.HTTP_403_FORBIDDEN
        )


class UnauthorizedException(StockSenseException):
    def __init__(self, message: str = "Authentication credentials required"):
        super().__init__(
            code="UNAUTHORIZED",
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED
        )


class ConflictException(StockSenseException):
    def __init__(self, message: str, details: Optional[List[Dict[str, Any]]] = None):
        super().__init__(
            code="CONFLICT",
            message=message,
            status_code=status.HTTP_409_CONFLICT,
            details=details
        )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StockSenseException)
    async def stock_sense_exception_handler(request: Request, exc: StockSenseException):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        details = [ErrorDetail(**d) for d in exc.details]
        return JSONResponse(
            status_code=exc.status_code,
            content=ErrorResponse(
                error=ErrorBody(
                    code=exc.code,
                    message=exc.message,
                    details=details,
                    request_id=req_id
                )
            ).model_dump()
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        details: List[ErrorDetail] = []
        for error in exc.errors():
            loc = " -> ".join(str(x) for x in error.get("loc", []))
            details.append(ErrorDetail(field=loc, message=error.get("msg", "Invalid field")))

        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=ErrorResponse(
                error=ErrorBody(
                    code="VALIDATION_ERROR",
                    message="Request payload failed schema validation",
                    details=details,
                    request_id=req_id
                )
            ).model_dump()
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        code = "HTTP_ERROR"
        if exc.status_code == 401:
            code = "UNAUTHORIZED"
        elif exc.status_code == 403:
            code = "FORBIDDEN"
        elif exc.status_code == 404:
            code = "NOT_FOUND"
        elif exc.status_code == 409:
            code = "CONFLICT"

        return JSONResponse(
            status_code=exc.status_code,
            content=ErrorResponse(
                error=ErrorBody(
                    code=code,
                    message=str(exc.detail),
                    details=[],
                    request_id=req_id
                )
            ).model_dump()
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        # Never leak stack traces to the client
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=ErrorResponse(
                error=ErrorBody(
                    code="INTERNAL_SERVER_ERROR",
                    message="An unexpected server error occurred. Please contact support.",
                    details=[],
                    request_id=req_id
                )
            ).model_dump()
        )
