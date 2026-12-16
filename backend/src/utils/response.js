/**
 * Utility for sending standardized success responses.
 * Usage: return successResponse(res, data, message);
 */
function successResponse(res, data = {}, message = '') {
  return res.status(200).json({
    success: true,
    data,
    message
  });
}

module.exports = {
  successResponse
};
