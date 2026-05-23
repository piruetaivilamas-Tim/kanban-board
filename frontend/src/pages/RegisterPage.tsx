import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Activity, Mail, Lock, User as UserIcon, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react'

export const RegisterPage: React.FC = () => {
  const { register, error, clearError } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    clearError()

    if (!name.trim() || !email.trim() || !password.trim()) {
      setLocalError('กรุณากรอกข้อมูลให้ครบทุกช่อง')
      return
    }

    if (password.length < 6) {
      setLocalError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร')
      return
    }

    try {
      setLoading(true)
      await register(email.trim(), password, name.trim())
      setSuccess(true)
      setTimeout(() => {
        navigate('/login')
      }, 2000)
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const activeError = localError || error

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme px-4 select-none relative overflow-hidden">
      {/* Ambient background glow blobs */}

      {/* Auth Card wrapper */}
      <div className="w-full max-w-md glass-premium hover-lift rounded-3xl p-8 text-left transition-all duration-300 z-10 relative">
        {/* Glow corner decoration */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-blue-200/45 to-transparent rounded-tr-3xl pointer-events-none" />

        {/* Logo and Brand */}
        <div className="flex flex-col items-center space-y-2.5 mb-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#123B7A] to-[#2563EB] flex items-center justify-center text-white shadow-lg shadow-blue-200/70 hover:rotate-6 transition-transform duration-300">
            <Activity className="w-8 h-8 animate-pulse" />
          </div>
          <h2 className="text-2xl font-black tracking-tight font-heading text-slate-950 mt-2">
            KanbanBoard
          </h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">
            
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-blue-100 mb-6">
          <Link
            to="/login"
            className="flex-1 pb-3 text-sm font-semibold text-slate-400 hover:text-blue-600 text-center transition-colors border-b border-transparent"
          >
            เข้าสู่ระบบ
          </Link>
          <button className="flex-1 pb-3 text-sm font-bold border-b-2 border-blue-500 text-blue-700 text-center focus:outline-none">
            สมัครสมาชิก
          </button>
        </div>

        {/* Success message */}
        {success ? (
          <div className="mb-5 p-5 rounded-3xl bg-emerald-50/70 border-2 border-emerald-200/50 text-emerald-600 flex items-start space-x-3 text-xs font-semibold animate-in zoom-in-95 duration-200 shadow-premium z-10 relative">
            <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5 text-emerald-500 animate-bounce" />
            <div>
              <p className="font-bold text-sm">สมัครสมาชิกสำเร็จ!</p>
              <p className="text-gray-500 mt-1 font-medium">กำลังนำทางไปยังหน้าล็อกอินภายในสักครู่...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Error message */}
            {activeError && (
              <div className="mb-5 p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/50 text-rose-500 flex items-start space-x-2 text-xs font-semibold animate-in fade-in duration-200 z-10 relative">
                <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                <span>{activeError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 z-10 relative">
              
              {/* Full Name */}
              <div>
                <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                  ชื่อ-นามสกุล (Name)
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-blue-300" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="สมชาย ใจดี"
                    className="w-full pl-12 pr-4 py-3 rounded-2xl border-2 border-blue-100/80 bg-white/90 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-200/70 transition-all font-semibold"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                  อีเมลผู้ใช้งาน (Email)
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-blue-300" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full pl-12 pr-4 py-3 rounded-2xl border-2 border-blue-100/80 bg-white/90 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-200/70 transition-all font-semibold"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                  รหัสผ่าน (Password)
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-blue-300" />
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className="w-full pl-12 pr-4 py-3 rounded-2xl border-2 border-blue-100/80 bg-white/90 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-200/70 transition-all font-semibold"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center space-x-2 py-3.5 bg-gradient-to-r from-[#123B7A] to-[#2563EB] hover:from-[#0D2E61] hover:to-[#1D4ED8] text-white rounded-2xl font-bold shadow-md shadow-blue-200/70 hover:shadow-lg hover:shadow-blue-300/60 hover:-translate-y-0.5 active:translate-y-0 active:scale-98 transition-all disabled:opacity-55"
              >
                <span>{loading ? 'กำลังลงทะเบียน...' : 'สมัครสมาชิกใหม่'}</span>
                {!loading && <ArrowRight className="w-4 h-4 animate-pulse" />}
              </button>

            </form>
          </>
        )}

        <p className="mt-6 text-center text-xs font-semibold text-slate-500 z-10 relative">
          มีบัญชีอยู่แล้ว?{' '}
          <Link to="/login" className="text-blue-700 hover:text-blue-600 font-bold hover:underline">
            เข้าสู่ระบบที่นี่
          </Link>
        </p>

      </div>
    </div>
  )
}
export default RegisterPage
