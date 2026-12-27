
export const sendEmail = async (to: string, subject: string, message: string): Promise<boolean> => {
  console.group('📧 [Email Service Simulation]');
  console.log(`%cEnviando para:`, 'color: #3b82f6; font-weight: bold;', to);
  console.log(`%cAssunto:`, 'color: #3b82f6; font-weight: bold;', subject);
  console.log(`%cMensagem:`, 'color: #64748b;', `\n${message}`);
  console.groupEnd();

  // Simula delay de rede/SMTP
  await new Promise(resolve => setTimeout(resolve, 1500));
  return true;
};

export const sendPasswordResetEmail = async (email: string, resetLink: string): Promise<boolean> => {
  const subject = 'Redefinição de Senha - ARL CLIMA';
  const message = `
    Olá,

    Recebemos uma solicitação para redefinir a senha da sua conta associada ao email: ${email}.
    
    Para criar uma nova senha, utilize o link abaixo:
    ${resetLink}
    
    Se você não solicitou essa alteração, ignore este e-mail.
    
    Atenciosamente,
    Equipe ARL CLIMA
  `;
  return sendEmail(email, subject, message);
};

export const sendOSNotification = async (
  email: string, 
  clientName: string, 
  osId: string, 
  type: string,
  description: string
): Promise<boolean> => {
  const subject = `Nova Ordem de Serviço #${osId.slice(0,8)} Criada`;
  const message = `
    Olá ${clientName},

    Uma nova Ordem de Serviço foi aberta em seu nome.

    ID: #${osId}
    Tipo: ${type}
    Solicitação: ${description}

    Nossa equipe técnica entrará em contato em breve para agendamento ou execução.
    Acompanhe o status pelo Portal do Cliente.

    Atenciosamente,
    Equipe ARL CLIMA
  `;
  return sendEmail(email, subject, message);
};
