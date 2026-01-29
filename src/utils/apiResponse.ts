import { Response } from "express";

export const successResponse = (
  res: Response,
  {
    message = "Success",
    data = null,
    statusCode = 200,
  }: {
    message?: string;
    data?: any;
    statusCode?: number;
  }
) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

export const errorResponse = (
  res: Response,
  {
    message = "Internal server error",
    statusCode = 500,
    error = null,
  }: {
    message?: string;
    statusCode?: number;
    error?: any;
  }
) => {
  return res.status(statusCode).json({
    success: false,
    message,
    error,
  });
};
