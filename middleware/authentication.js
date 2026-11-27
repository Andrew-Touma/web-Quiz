export function authenticated(req, res, next) {
  const { username, password } = req.body || {};
  if (username && password && String(username).trim() !== "" && String(password).trim() !== "") {
    return next();
  }
  return res.status(400).json({
    success: false,
    alertMessage: "uncssucsessful",
    message: "uncssucsessful"
  });
}

export const authenticate = authenticated;

export default authenticated;
