import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { apiChatService } from '../services/apiChat';
import { trackEvent } from '@/utils/analytics';

const AgentContext = createContext();

export const AgentProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState(null);

  useEffect(() => {
    if (isAuthenticated && user?.agents?.length > 0) {
      setAgents(user.agents);

      const savedId = localStorage.getItem('selectedAgentId');
      const saved = savedId ? user.agents.find(a => a.agent?.id === parseInt(savedId)) : null;
      const defaultAgent = user.agents.find(a => a.is_default);
      const agent = saved || defaultAgent || user.agents[0];

      setSelectedAgent(agent);
      apiChatService.setAgentId(agent.agent?.id);
    } else {
      setAgents([]);
      setSelectedAgent(null);
    }
  }, [isAuthenticated, user]);

  const selectAgent = useCallback((agentId) => {
    const agent = agents.find(a => a.agent?.id === agentId);
    if (agent && agent.agent?.id !== selectedAgent?.agent?.id) {
      setSelectedAgent(agent);
      localStorage.setItem('selectedAgentId', agent.agent?.id);
      apiChatService.setAgentId(agent.agent?.id);
      trackEvent('agente_selecionado', {
        agent_id: agent.agent?.id ?? null,
        agent_name: agent.agent?.name ?? null,
      });
    }
  }, [agents, selectedAgent]);

  const suggestions = selectedAgent?.agent?.suggestions?.map(s => s.name) || [];

  const value = {
    agents,
    selectedAgent,
    selectAgent,
    suggestions,
  };

  return (
    <AgentContext.Provider value={value}>
      {children}
    </AgentContext.Provider>
  );
};

export const useAgent = () => {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error('useAgent deve ser usado dentro de um AgentProvider');
  }
  return context;
};

export default AgentContext;
