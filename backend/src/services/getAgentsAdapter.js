const VapiAgentsAdapter = require('./vapi/vapiAgentsAdapter');
const RetellAgentsAdapter = require('./retell/retellAgentsAdapter');

/**
 * Returns the correct Agents adapter for the given agency.
 * @param {Object} agency - Agency object with provider and apiKey fields.
 */
function getAgentsAdapterForAgency(agency) {
  if (!agency || !agency.provider || !agency.apiKey) {
    throw new Error('Agency provider and apiKey are required');
  }
  if (agency.provider === 'vapi') {
    return new VapiAgentsAdapter(agency.apiKey);
  }
  if (agency.provider === 'retell') {
    return new RetellAgentsAdapter(agency.apiKey);
  }
  throw new Error('Unknown provider: ' + agency.provider);
}

module.exports = getAgentsAdapterForAgency;
