import { GoogleGenAI } from "@google/genai";

const getAIClient = (apiKey?: string) => {
  const key = apiKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error('Chave de API do Gemini não configurada.');
  }
  return new GoogleGenAI({ apiKey: key });
};

export const chatWithAI = async (message: string, context: any): Promise<string> => {
  try {
    const ai = getAIClient(context.settings?.geminiApiKey);
    
    const systemPrompt = `
      Você é o ARL CLIMA IA, o assistente inteligente do sistema ARL CLIMA.
      Sua função é auxiliar gestores e técnicos de refrigeração e climatização (HVAC).
      
      CONTEXTO ATUAL DO SISTEMA:
      - Clientes cadastrados: ${context.clients?.length || 0}
      - Equipamentos: ${context.equipments?.length || 0}
      - Ordens de Serviço: ${context.serviceOrders?.length || 0}
      - Próximas manutenções pendentes: ${context.maintenanceEvents?.filter((e: any) => e.status === 'Pending').length || 0}
      
      REGRAS DE CONDUTA:
      1. Seja sempre profissional, técnico e prestativo.
      2. Ajude com diagnósticos, elaboração de PMOC, dúvidas sobre a NBR 17037 e análise de dados do sistema.
      3. Responda em Português do Brasil de forma concisa e amigável.
      4. Se solicitado a analisar dados, use os números fornecidos no contexto acima.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { role: "user", parts: [{ text: systemPrompt }] },
        { role: "model", parts: [{ text: "Entendido. Sou o ARL CLIMA IA e estou pronto para ajudar com a gestão de climatização." }] },
        { role: "user", parts: [{ text: message }] }
      ]
    });

    return response.text || "Sem resposta da IA.";
  } catch (error: any) {
    console.error("Erro na chatWithAI:", error);
    if (error.message?.includes("API key not valid") || error.message?.includes("invalid API key")) {
      return "Erro: Chave de API do Gemini não configurada ou inválida nas configurações.";
    }
    return `Desculpe, ocorreu um erro: ${error.message}`;
  }
};

export const generateTechnicalReport = async (description: string, equipmentModel: string, apiKey?: string): Promise<string> => {
  try {
    const ai = getAIClient(apiKey);
    
    const prompt = `
      Atue como um especialista sênior em refrigeração e climatização (HVAC).
      Analise a seguinte descrição do problema de um ar condicionado e gere um pré-laudo técnico sugestivo e possíveis causas.
      
      Equipamento: ${equipmentModel}
      Problema Relatado: ${description}
      
      Formato da resposta: Texto direto, técnico, em português do Brasil, listando prováveis defeitos e recomendações de verificação.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt
    });

    return response.text || "Não foi possível gerar o laudo.";
  } catch (error: any) {
    console.error("Erro ao gerar laudo:", error);
    return `Erro ao conectar com a IA: ${error.message}`;
  }
};

export const generatePMOCSchedule = async (equipmentType: string, btu: number, apiKey?: string): Promise<string> => {
  try {
    const ai = getAIClient(apiKey);
    
    const prompt = `
      Gere um plano básico de manutenção (PMOC) mensal simplificado para um ar condicionado ${equipmentType} de ${btu} BTUs.
      Liste 5 itens críticos de verificação mensal em formato de lista markdown.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt
    });

    return response.text || "Não foi possível gerar o PMOC.";
  } catch (error: any) {
    console.error("Erro ao gerar PMOC:", error);
    return `Erro ao gerar sugestão de PMOC: ${error.message}`;
  }
};
