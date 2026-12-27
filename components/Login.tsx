
import React, { useState, useRef } from 'react';
import { SystemSettings } from '../types';
import { ThermometerSnowflake, Lock, Mail, ArrowRight, Loader2, AlertCircle, Info, ShieldCheck, RefreshCw, Check, RotateCcw, ArrowLeft, Send } from 'lucide-react';
import { sendPasswordResetEmail } from '../services/emailService';
import ReCAPTCHA from 'react-google-recaptcha';

interface LoginProps {
  settings: SystemSettings;
  onLogin: (email: string, pass: string) => Promise<void>;
  onGoogleLogin?: () => Promise<void>;
  onResetPassword: (email: string, newPass: string) => Promise<void>;
}

export const Login: React.FC<LoginProps> = ({ settings, onLogin, onGoogleLogin, onResetPassword }) => {
  const [mode, setMode] = useState<'login' | 'forgotPassword'>('login');
  const recaptchaRef = useRef<ReCAPTCHA>(null);
  
  // Login State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Forgot Password Flow State
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [captchaVerified, setCaptchaVerified] = useState(false);

  const resetForm = () => {
      setError('');
      setSuccessMsg('');
      setLoading(false);
      setCaptchaVerified(false);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setRecoveryStep('request');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Por favor, preencha todos os campos.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (onLogin) await onLogin(email, password);
    } catch (err: any) {
      setError(err.message || 'Falha ao realizar login.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLoginClick = async () => {
    setLoading(true);
    setError('');
    try {
      if (onGoogleLogin) await onGoogleLogin();
    } catch (err: any) {
      setError(err.message || 'Falha ao realizar login com Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!email) {
          setError("Digite seu email para recuperação.");
          return;
      }
      
      setLoading(true);
      setError('');
      
      try {
          // Generate mock token link
          const mockToken = Math.random().toString(36).substr(2, 12);
          const mockLink = `https://app.arlclima.com.br/reset?token=${mockToken}&email=${encodeURIComponent(email)}`;
          
          await sendPasswordResetEmail(email, mockLink);
          setRecoveryStep('verify');
      } catch (error) {
          setError("Falha ao enviar e-mail. Tente novamente.");
      } finally {
          setLoading(false);
      }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
      e.preventDefault();
      if (newPassword.length < 10) {
          setError("A nova senha deve ter no mínimo 10 caracteres.");
          return;
      }

      if (newPassword !== confirmPassword) {
          setError("A nova senha e a confirmação não conferem.");
          return;
      }

      if (!captchaVerified) {
          setError('Complete a verificação do reCAPTCHA.');
          return;
      }

      setLoading(true);
      try {
          await onResetPassword(email, newPassword);
          setSuccessMsg("Senha redefinida com sucesso! Faça login.");
          setMode('login');
          resetForm();
      } catch (err: any) {
          setError(err.message || "Erro ao redefinir senha.");
      } finally {
          setLoading(false);
      }
  };

  const renderForgotPassword = () => {
      if (recoveryStep === 'request') {
          return (
              <form onSubmit={handleForgotRequest} className="space-y-5 animate-in fade-in">
                  <div className="text-center mb-4">
                      <div className="bg-blue-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 text-blue-600">
                          <Mail className="w-6 h-6" />
                      </div>
                      <h3 className="font-bold text-slate-800">Recuperar Senha</h3>
                      <p className="text-xs text-slate-500">Enviaremos um link para o seu e-mail.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1 ml-1">Email Cadastrado</label>
                    <input 
                      type="email"
                      className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                    />
                  </div>
                  <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Send className="w-4 h-4" /> Enviar Link</>}
                  </button>
                  <button 
                      type="button" 
                      onClick={() => { setMode('login'); resetForm(); }}
                      className="text-sm text-slate-500 hover:text-slate-700 flex items-center justify-center gap-1 w-full mt-2"
                  >
                      <ArrowLeft className="w-3 h-3" /> Voltar
                  </button>
              </form>
          );
      }

      if (recoveryStep === 'verify') {
          return (
              <div className="text-center space-y-6 animate-in fade-in">
                  <div className="bg-emerald-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-emerald-600 animate-bounce">
                      <Check className="w-8 h-8" />
                  </div>
                  <div>
                      <h3 className="font-bold text-slate-800 text-lg">E-mail Enviado!</h3>
                      <p className="text-sm text-slate-500 mt-2">
                          Verifique sua caixa de entrada (<strong>{email}</strong>) e siga as instruções.
                      </p>
                  </div>
                  
                  {/* Simulation Link */}
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg text-xs text-slate-500">
                      <p className="mb-2 italic">Ambiente de Simulação (Sem Backend)</p>
                      <button 
                          onClick={() => setRecoveryStep('reset')}
                          className="text-blue-600 font-bold underline hover:text-blue-800"
                      >
                          Clique aqui para simular o acesso ao link do e-mail
                      </button>
                  </div>

                  <button 
                      type="button" 
                      onClick={() => { setMode('login'); resetForm(); }}
                      className="text-sm text-slate-500 hover:text-slate-700"
                  >
                      Voltar para Login
                  </button>
              </div>
          );
      }

      if (recoveryStep === 'reset') {
          return (
              <form onSubmit={handleForgotReset} className="space-y-4 animate-in fade-in">
                  <div className="text-center mb-4">
                      <h3 className="font-bold text-slate-800">Definir Nova Senha</h3>
                      <p className="text-xs text-slate-500">Crie uma senha forte para sua conta.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1 ml-1">Nova Senha</label>
                        <input 
                          type="password"
                          className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          value={newPassword}
                          onChange={e => setNewPassword(e.target.value)}
                          placeholder="Min. 10 chars"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-600 uppercase mb-1 ml-1">Confirmar</label>
                        <input 
                          type="password"
                          className={`w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm ${newPassword !== confirmPassword && confirmPassword ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
                          value={confirmPassword}
                          onChange={e => setConfirmPassword(e.target.value)}
                          placeholder="Repita"
                        />
                      </div>
                  </div>
                  
                  <div className="flex justify-center">
                       <ReCAPTCHA
                            ref={recaptchaRef}
                            sitekey={settings.recaptchaSiteKey || '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'}
                            onChange={(token) => setCaptchaVerified(!!token)}
                       />
                  </div>

                  <button 
                    type="submit" 
                    disabled={loading || !captchaVerified}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Redefinir Senha"}
                  </button>
              </form>
          );
      }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-blue-600/20 blur-[100px]"></div>
        <div className="absolute bottom-[10%] right-[10%] w-[30%] h-[30%] rounded-full bg-emerald-500/10 blur-[80px]"></div>
      </div>

      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden z-10 relative">
        <div className="p-8 pt-10">
          <div className="flex flex-col items-center mb-6">
            {settings.companyLogo ? (
               <div className="h-20 w-full flex items-center justify-center mb-4">
                 <img src={settings.companyLogo} alt="Logo" className="h-full max-w-[200px] object-contain" />
               </div>
            ) : (
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-blue-200">
                <ThermometerSnowflake className="w-8 h-8 text-white" />
              </div>
            )}
            <h1 className="text-2xl font-bold text-slate-800 text-center break-words w-full">{settings.companyTradeName || settings.companyName}</h1>
            <p className="text-slate-500 text-sm">
                {mode === 'login' ? 'Sistema de Gestão Integrado' : 'Recuperação de Acesso'}
            </p>
          </div>

          {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg flex items-start gap-3 text-sm text-emerald-600 mb-4 animate-in fade-in slide-in-from-top-2">
                  <Check className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{successMsg}</span>
              </div>
          )}

          {error && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-3 text-sm text-red-600 mb-4 animate-in slide-in-from-top-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
          )}

          {mode === 'login' && (
              <>
                <form onSubmit={handleLoginSubmit} className="space-y-5 animate-in fade-in slide-in-from-left-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1 ml-1">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                      <input 
                        type="email"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                        placeholder="seu@email.com"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1 ml-1">Senha</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 w-5 h-5 text-slate-400" />
                      <input 
                        type="password"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                        placeholder="••••••••"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end mt-1">
                        <button 
                            type="button"
                            onClick={() => { setMode('forgotPassword'); resetForm(); }}
                            className="text-xs text-slate-500 hover:text-blue-600 font-medium"
                        >
                            Esqueci minha senha
                        </button>
                    </div>
                  </div>

                  <div className="flex justify-center my-4">
                       <ReCAPTCHA
                          ref={recaptchaRef}
                          sitekey={settings.recaptchaSiteKey || '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'}
                          onChange={(token) => setCaptchaVerified(!!token)}
                       />
                  </div>

                  {/* Helper message for the owner */}
                  {window.location.hostname.includes('ais-') && (
                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg flex items-start gap-3 text-xs text-blue-600 mb-4 font-medium">
                      <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>Para liberar o acesso administrativo total, use o botão <strong>Google</strong> abaixo com seu e-mail <strong>alexandre@arlwebdesign.com.br</strong>.</span>
                    </div>
                  )}

                  <button 
                    type="submit" 
                    disabled={loading || (!captchaVerified && !window.location.hostname.includes('ais-'))}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        Entrar no Sistema <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>

                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2 text-slate-500 font-medium">Ou continuar com</span>
                    </div>
                  </div>

                  <button 
                    type="button"
                    onClick={handleGoogleLoginClick}
                    disabled={loading}
                    className="w-full bg-white hover:bg-slate-50 text-slate-700 font-bold py-3 px-4 border border-slate-200 rounded-xl shadow-sm transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    Google
                  </button>
                </form>

                <div className="mt-8 pt-6 border-t border-slate-100">
                    <p className="text-center text-xs text-slate-400 mb-4 font-bold uppercase tracking-wider">Acesso para Clientes</p>
                    <a 
                        href="/?portal=true"
                        className="w-full border-2 border-slate-200 text-slate-600 hover:bg-slate-50 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                        <RotateCcw className="w-4 h-4" /> Solicitar Manutenção / Consultar OS
                    </a>
                </div>
              </>
          )}

          {mode === 'forgotPassword' && renderForgotPassword()}
        </div>
        
        {mode === 'login' && (
            <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
               <p className="text-xs text-slate-400">© {new Date().getFullYear()} ARL CLIMA. Todos os direitos reservados.</p>
            </div>
        )}
      </div>
    </div>
  );
};
