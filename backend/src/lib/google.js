const { OAuth2Client } = require('google-auth-library');

// Returns { sub, email, email_verified, name } for a valid Google credential, or throws.
async function verifyGoogleCredential(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
  return ticket.getPayload();
}

module.exports = { verifyGoogleCredential };
