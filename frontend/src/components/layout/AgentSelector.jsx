import React from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Bot, Check, ChevronDown } from 'lucide-react';
import { useAgent } from '@/context/AgentContext';

const AgentSelector = () => {
  const { agents, selectedAgent, selectAgent } = useAgent();

  if (!agents || agents.length === 0) {
    return null;
  }

  // Se só tem 1 agente, mostrar apenas o nome (sem dropdown)
  if (agents.length === 1) {
    return (
      <div className="flex items-center space-x-2 px-3 py-2 bg-muted rounded-lg border border-border">
        <Bot className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium text-foreground truncate">
          {selectedAgent?.agent?.name}
        </span>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-between"
        >
          <div className="flex items-center space-x-2 truncate">
            <Bot className="h-4 w-4 text-primary flex-shrink-0" />
            <span className="truncate">
              {selectedAgent?.agent?.name || 'Selecionar agente'}
            </span>
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72" align="start">
        <DropdownMenuLabel>Agentes disponíveis</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {agents.map((a) => (
          <DropdownMenuItem
            key={a.agent_id}
            onClick={() => selectAgent(a.agent?.id)}
            className="cursor-pointer"
          >
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center space-x-2">
                <Bot className="h-4 w-4 text-muted-foreground" />
                <span>{a.agent?.name}</span>
              </div>
              {a.agent?.id === selectedAgent?.agent?.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AgentSelector;
