/**
 * AgentsService interface (abstract class).
 * All provider adapters must implement these methods.
 */
class AgentsService {
  async listAgents() {
    throw new Error('listAgents() not implemented');
  }
  async getAgent(id) {
    throw new Error('getAgent() not implemented');
  }
  async createAgent(data) {
    throw new Error('createAgent() not implemented');
  }
  async updateAgent(id, data) {
    throw new Error('updateAgent() not implemented');
  }
  async deleteAgent(id) {
    throw new Error('deleteAgent() not implemented');
  }
}

module.exports = AgentsService;
