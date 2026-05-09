/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { useState, useEffect, type ReactNode } from 'react';
import { submitApplication, ApplicationPayload } from './api';
import { AdminDashboard } from './AdminDashboard';
import { StatusPage } from './StatusPage';

const FadeIn = ({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-50px' }}
    transition={{ duration: 0.6, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
    className={className}
  >
    {children}
  </motion.div>
);

export default function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isAdminRoute = pathname === '/admin' || pathname === '/admin/dashboard';
  const [showStatusPage, setShowStatusPage] = useState(false);
  const [statusPageToken, setStatusPageToken] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [quizSlide, setQuizSlide] = useState(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [statusToken, setStatusToken] = useState('');

  useEffect(() => {
    if (isAdminRoute) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (token) {
      setShowStatusPage(true);
      setStatusPageToken(token);
    }
  }, [isAdminRoute]);

  // State for custom input fields
  const [customInputs, setCustomInputs] = useState({
    q3: '',
    q6: '',
    q9: '',
  });

  // Track slider interaction for Q4
  const [sliderInteracted, setSliderInteracted] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    fullName: '',
    age: '',
    gender: '',
    email: '',
    profession: '',
    phone: '',
    socialProfile: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});

  const logoSrc = `${import.meta.env.BASE_URL}logo2_look.jpeg`;
  const logoFallbackSrc =
    'https://images.unsplash.com/photo-1542282088-fe8426682b8f?q=80&w=200&auto=format&fit=crop';

  const handleQuizAnswer = (slide: number, answer: any, isMultiSelect = false) => {
    if (isMultiSelect) {
      setQuizAnswers((prev) => {
        const current = Array.isArray(prev[slide]) ? prev[slide] : [];
        return {
          ...prev,
          [slide]: current.includes(answer)
            ? current.filter((a) => a !== answer)
            : [...current, answer],
        };
      });
    } else {
      setQuizAnswers((prev) => ({ ...prev, [slide]: answer }));
    }
  };

  const handleTextInput = (slide: number, value: string) => {
    const key = `q${slide}` as keyof typeof customInputs;
    setCustomInputs(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleAddCustomInput = (slide: number) => {
    const key = `q${slide}` as keyof typeof customInputs;
    const value = customInputs[key]?.trim() || '';
    
    if (!value) return; // Prevent empty entries

    // Get current array for this slide (only for array-type questions)
    const current = quizAnswers[slide];
    const currentAnswers = Array.isArray(current) ? current : [];

    // Prevent duplicates
    if (currentAnswers.includes(value)) return;
    
    // Add to answers
    const updatedAnswers = [...currentAnswers, value];
    setQuizAnswers(prev => ({
      ...prev,
      [slide]: updatedAnswers
    }));
    
    // Clear input
    setCustomInputs(prev => ({
      ...prev,
      [key]: ''
    }));
  };

  const handleBoundaryToggle = (hasBoundaries: boolean) => {
    setQuizAnswers((prev) => ({
      ...prev,
      [9]: { hasBoundaries, selected: hasBoundaries ? [] : [] },
    }));
  };

  const handleBoundarySelect = (boundary: string) => {
    setQuizAnswers((prev) => {
      const current = prev[9] || { hasBoundaries: false, selected: [] };
      return {
        ...prev,
        [9]: {
          ...current,
          selected: current.selected.includes(boundary)
            ? current.selected.filter((b) => b !== boundary)
            : [...current.selected, boundary],
        },
      };
    });
  };

  const prevSlide = () => {
    if (quizSlide > 1) {
      setQuizSlide((prev) => prev - 1);
    }
  };

  // Form validation and navigation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  const validateEmail = (email: string): boolean => {
    return emailRegex.test(email.trim());
  };

  const validatePhone = (phone: string): boolean => {
    const phoneDigitsOnly = phone.replace(/[^\d+]/g, '');
    const phoneDigitCount = phoneDigitsOnly.replace(/\D/g, '').length;
    return phoneDigitCount >= 10 && phoneDigitCount <= 15;
  };

  const validateField = (field: string, value: string): string | null => {
    if (field === 'fullName' && !value.trim()) return 'Full Name is required';
    if (field === 'age' && (!value || parseInt(value) <= 0)) return 'Age is required';
    if (field === 'gender' && !value) return 'Gender is required';
    if (field === 'email' && !value.trim()) return 'Email is required';
    if (field === 'email' && value.trim() && !validateEmail(value)) return 'Enter a valid email address';
    if (field === 'profession' && !value.trim()) return 'Profession is required';
    if (field === 'phone' && !value.trim()) return 'Phone Number is required';
    if (field === 'phone' && value.trim() && !validatePhone(value)) return 'Enter a valid phone number (10-15 digits)';
    if (field === 'socialProfile' && !value.trim()) return 'Social Profile is required';
    return null;
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    Object.keys(formData).forEach((field) => {
      const fieldKey = field as keyof typeof formData;
      const error = validateField(field, formData[fieldKey]);
      if (error) {
        errors[field] = error;
      }
    });

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormInputChange = (field: string, value: string) => {
    let finalValue = value;
    
    // Filter phone input to allow only numbers and optional +
    if (field === 'phone') {
      finalValue = value.replace(/[^\d+]/g, '');
      // Ensure + is only at the start
      if (finalValue.includes('+') && !finalValue.startsWith('+')) {
        finalValue = '+' + finalValue.replace(/\+/g, '');
      }
    }
    
    setFormData((prev) => ({ ...prev, [field]: finalValue }));
    
    // Remove error immediately if field becomes valid
    const error = validateField(field, finalValue);
    if (!error && formErrors[field]) {
      setFormErrors((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
  };

  const handleFieldBlur = (field: string) => {
    // Mark field as touched
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    
    // Validate this field
    const error = validateField(field, formData[field as keyof typeof formData]);
    
    if (error) {
      setFormErrors((prev) => ({ ...prev, [field]: error }));
    } else {
      setFormErrors((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
  };

  const handleApplicationNext = () => {
    if (validateForm()) {
      const quizSection = document.getElementById('quiz');
      if (quizSection) {
        quizSection.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleQuizSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const payload: ApplicationPayload = {
        form: {
          fullName: formData.fullName,
          age: formData.age,
          gender: formData.gender,
          email: formData.email,
          profession: formData.profession,
          phone: formData.phone,
          socialProfile: formData.socialProfile,
        },
        quiz: {
          q1: quizAnswers[1],
          q2: quizAnswers[2],
          q3: quizAnswers[3],
          q4: quizAnswers[4],
          q5: quizAnswers[5],
          q6: quizAnswers[6],
          q7: quizAnswers[7],
          q8: quizAnswers[8],
          q9: quizAnswers[9],
        },
      };
      const response = await submitApplication(payload);
      setStatusToken(response.statusToken);
      setIsSubmitted(true);
      setQuizSlide(10);
    } catch (err: any) {
      const message = err.code === 'APPLICATION_EXISTS'
        ? 'An application with this email already exists.'
        : err.fields
          ? `Validation failed: ${Object.values(err.fields).join(', ')}`
          : err.message || 'Submission failed. Please try again.';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAdminRoute) {
    return <AdminDashboard />;
  }

  if (showStatusPage && statusPageToken) {
    return <StatusPage token={statusPageToken} />;
  }

  return (
    <div className="min-h-screen text-primary selection:bg-[var(--color-accent)] selection:text-white">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-md border-b border-transparent transition-colors">
        <nav className="flex items-center justify-between px-8 md:px-20 py-4 max-w-7xl mx-auto w-full relative">
          {/* Left: Logo */}
          <div className="flex-1 flex justify-start">
            <img
              src={logoSrc}
              alt="UNDRGROUND Logo"
              className="h-10 md:h-12 w-10 md:w-12 object-cover rounded-xl"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = logoFallbackSrc;
              }}
            />
          </div>

          {/* Center: Title */}
          <div className="absolute left-1/2 -translate-x-1/2 text-xl md:text-2xl font-bold tracking-[0.2em] uppercase text-primary">
            UNDRGROUND
          </div>

          {/* Right: Apply Now */}
          <div className="flex-1 flex justify-end">
            <a
              href="#apply"
              className="hidden md:inline-block bg-[var(--color-accent)] text-white px-6 py-3 label-sm hover:bg-[var(--color-accent)]/80 transition-transform active:scale-95"
            >
              Apply Now
            </a>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative min-h-screen flex items-center pt-24 px-8 md:px-20 max-w-7xl mx-auto">
          <div className="w-full">
            <FadeIn delay={0.2} className="relative h-[600px] w-full overflow-hidden bg-black flex items-center justify-center rounded-3xl">
              <img
                className="object-cover w-full h-full opacity-60"
                alt="Underground Event"
                src="/logo1.jpeg"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent"></div>
            </FadeIn>
          </div>
        </section>





        {/* Application */}
        <section id="apply" className="py-24 px-8 md:px-20 max-w-7xl mx-auto">
          {!isSubmitted ? (
            <div className="w-full">
              <FadeIn className="text-center mb-16">
                <span className="label-sm text-secondary mb-4 block">
                  Become Part of the 22
                </span>
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
                  Application Form
                </h2>
              </FadeIn>
              
              <FadeIn className="bg-[#0a0a0a] rounded-3xl p-10 md:p-14 border border-[#222] shadow-[0_0_50px_rgba(123,44,191,0.1)] text-center min-h-[500px] flex flex-col justify-center max-w-4xl mx-auto">
                  <form className="space-y-8 text-left w-full" onSubmit={(e) => e.preventDefault()}>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                          Full Name
                        </label>
                        <input
                          autoComplete="off"
                          className={`form-input-editorial ${(touchedFields.fullName || Object.keys(formErrors).length > 0) && formErrors.fullName ? 'border-red-500/50 bg-red-500/5' : ''}`}
                          placeholder="Aarav Sharma"
                          type="text"
                          value={formData.fullName}
                          onChange={(e) => handleFormInputChange('fullName', e.target.value)}
                          onBlur={() => handleFieldBlur('fullName')}
                        />
                        {(touchedFields.fullName || Object.keys(formErrors).length > 0) && formErrors.fullName && <p className="text-red-400 text-xs mt-1">{formErrors.fullName}</p>}
                      </div>
                      <div className="grid grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                            Age
                          </label>
                          <input
                            className={`form-input-editorial ${(touchedFields.age || Object.keys(formErrors).length > 0) && formErrors.age ? 'border-red-500/50 bg-red-500/5' : ''}`}
                            placeholder="28"
                            type="number"
                            value={formData.age}
                            onChange={(e) => handleFormInputChange('age', e.target.value)}
                            onBlur={() => handleFieldBlur('age')}
                          />
                          {(touchedFields.age || Object.keys(formErrors).length > 0) && formErrors.age && <p className="text-red-400 text-xs mt-1">{formErrors.age}</p>}
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                            Gender
                          </label>
                          <select 
                            className={`form-input-editorial appearance-none ${(touchedFields.gender || Object.keys(formErrors).length > 0) && formErrors.gender ? 'border-red-500/50 bg-red-500/5' : ''}`}
                            value={formData.gender}
                            onChange={(e) => handleFormInputChange('gender', e.target.value)}
                            onBlur={() => handleFieldBlur('gender')}
                          >
                            <option value="">Select...</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Non-binary">Non-binary</option>
                          </select>
                          {(touchedFields.gender || Object.keys(formErrors).length > 0) && formErrors.gender && <p className="text-red-400 text-xs mt-1">{formErrors.gender}</p>}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                          Email
                        </label>
                        <input
                          className={`form-input-editorial ${(touchedFields.email || Object.keys(formErrors).length > 0) && formErrors.email ? 'border-red-500/50 bg-red-500/5' : ''}`}
                          placeholder="example@email.com"
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleFormInputChange('email', e.target.value)}
                          onBlur={() => handleFieldBlur('email')}
                        />
                        {(touchedFields.email || Object.keys(formErrors).length > 0) && formErrors.email && <p className="text-red-400 text-xs mt-1">{formErrors.email}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                          Profession
                        </label>
                        <input
                          className={`form-input-editorial ${(touchedFields.profession || Object.keys(formErrors).length > 0) && formErrors.profession ? 'border-red-500/50 bg-red-500/5' : ''}`}
                          placeholder="Product Designer"
                          type="text"
                          value={formData.profession}
                          onChange={(e) => handleFormInputChange('profession', e.target.value)}
                          onBlur={() => handleFieldBlur('profession')}
                        />
                        {(touchedFields.profession || Object.keys(formErrors).length > 0) && formErrors.profession && <p className="text-red-400 text-xs mt-1">{formErrors.profession}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                          Phone Number
                        </label>
                        <input
                          className={`form-input-editorial ${(touchedFields.phone || Object.keys(formErrors).length > 0) && formErrors.phone ? 'border-red-500/50 bg-red-500/5' : ''}`}
                          placeholder="+91 98XXX XXXXX"
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => handleFormInputChange('phone', e.target.value)}
                          onBlur={() => handleFieldBlur('phone')}
                        />
                        {(touchedFields.phone || Object.keys(formErrors).length > 0) && formErrors.phone && <p className="text-red-400 text-xs mt-1">{formErrors.phone}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase font-bold tracking-widest text-secondary">
                          Social Profile (LinkedIn/IG)
                        </label>
                        <input
                          className={`form-input-editorial ${(touchedFields.socialProfile || Object.keys(formErrors).length > 0) && formErrors.socialProfile ? 'border-red-500/50 bg-red-500/5' : ''}`}
                          placeholder="instagram.com/aarav"
                          type="url"
                          value={formData.socialProfile}
                          onChange={(e) => handleFormInputChange('socialProfile', e.target.value)}
                          onBlur={() => handleFieldBlur('socialProfile')}
                        />
                        {(touchedFields.socialProfile || Object.keys(formErrors).length > 0) && formErrors.socialProfile && <p className="text-red-400 text-xs mt-1">{formErrors.socialProfile}</p>}
                      </div>
                      <button
                        onClick={handleApplicationNext}
                        className="w-full rounded-2xl bg-[var(--color-accent)] text-white py-5 label-sm tracking-[0.2em] mt-8 transition-all hover:bg-[var(--color-accent)]/80 hover:shadow-[0_10px_30px_rgba(123,44,191,0.3)] active:scale-[0.98]"
                        type="button"
                      >
                        NEXT
                      </button>
                    </form>
              </FadeIn>
            </div>
          ) : (
            <FadeIn className="text-center py-24 max-w-2xl mx-auto space-y-8">
              <CheckCircle className="w-20 h-20 text-[var(--color-accent)] mx-auto stroke-[1]" />
              <h2 className="text-4xl md:text-5xl font-bold tracking-tight">
                Application Received.
              </h2>
              <p className="text-lg text-secondary leading-relaxed">
                Thank you for sharing your story. We curate our groups weekly
                and will reach out via WhatsApp/Email if there's a match for our
                next Hyderabad chapter.
              </p>
              <div className="pt-8">
                <button
                  onClick={() => {
                    setIsSubmitted(false);
                  }}
                  className="label-sm border-b-2 border-primary pb-1 hover:text-[var(--color-accent)] hover:border-[var(--color-accent)] transition-colors"
                >
                  Return Home
                </button>
              </div>
            </FadeIn>
          )}
        </section>

        {/* Quiz Section */}
        <section id="quiz" className="py-24 px-8 md:px-20 max-w-7xl mx-auto">
          <FadeIn className="text-center mb-16">
            <span className="label-sm text-secondary mb-4 block">
              The Vibe Check
            </span>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              Interactive Quiz
            </h2>
          </FadeIn>
          
          <FadeIn className="bg-[#0a0a0a] rounded-3xl p-10 md:p-14 border border-[#222] shadow-[0_0_50px_rgba(123,44,191,0.1)] text-center min-h-[500px] flex flex-col justify-center max-w-4xl mx-auto">
            {quizSlide === 1 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">In a room full of strangers…</h3>
                <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto w-full">
                  {[
                    { label: 'Find one person', emoji: '👤' },
                    { label: 'Observe first', emoji: '👀' },
                    { label: 'Talk to everyone', emoji: '🤝' },
                    { label: 'Wait to be approached', emoji: '⏳' },
                  ].map(opt => (
                    <button key={opt.label} onClick={() => handleQuizAnswer(1, opt.label)} className={`px-4 py-6 rounded-2xl border transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-[0_10px_30px_rgba(123,44,191,0.3)] font-medium label-sm flex flex-col items-center gap-2 ${quizAnswers[1] === opt.label ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white' : 'bg-[#141414] border-[#333] text-primary hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)]'}`}>
                      <span className="text-3xl">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quizSlide === 2 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Social energy at parties</h3>
                <div className="flex flex-col gap-4 max-w-sm mx-auto w-full">
                  {[
                    { label: 'Chill observer', emoji: '😌' },
                    { label: 'Storyteller', emoji: '📖' },
                    { label: 'Chaos creator', emoji: '😅' },
                    { label: 'Dance-floor person', emoji: '💃' },
                    { label: 'One-on-one', emoji: '🗣️' },
                  ].map(opt => (
                    <button key={opt.label} onClick={() => handleQuizAnswer(2, opt.label)} className={`px-6 py-4 rounded-2xl border transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-[0_10px_30px_rgba(123,44,191,0.3)] font-medium label-sm flex items-center gap-3 justify-start ${quizAnswers[2] === opt.label ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white' : 'bg-[#141414] border-[#333] text-primary hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)]'}`}>
                      <span className="text-2xl">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quizSlide === 3 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">What makes someone easy to talk to?</h3>
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-3 justify-center max-w-2xl mx-auto">
                    {['Good listener', 'Funny', 'Non-judgmental', 'Similar interests', 'Asks questions', 'Chill vibe'].map(opt => (
                      <button key={opt} onClick={() => handleQuizAnswer(3, opt, true)} className={`px-4 py-2 rounded-full label-xs font-medium transition-all ${Array.isArray(quizAnswers[3]) && quizAnswers[3].includes(opt) ? 'bg-[var(--color-accent)] text-white border border-[var(--color-accent)]' : 'bg-[#141414] border border-[#333] text-primary hover:border-[var(--color-accent)]'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 pt-6 border-t border-[#333]">
                    <label className="text-xs uppercase font-bold tracking-widest text-secondary block mb-3">Something else?</label>
                    <div className="flex gap-2 w-full max-w-sm mx-auto mb-3">
                      <input
                        type="text"
                        placeholder="Tell us..."
                        value={customInputs.q3}
                        onChange={(e) => handleTextInput(3, e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddCustomInput(3)}
                        className="flex-1 px-4 py-3 rounded-lg bg-[#141414] border border-[#333] text-primary placeholder-secondary focus:border-[var(--color-accent)] focus:outline-none transition-colors"
                      />
                      <button
                        onClick={() => handleAddCustomInput(3)}
                        className="px-4 py-3 rounded-lg bg-[var(--color-accent)] text-white font-bold text-xs uppercase tracking-widest hover:opacity-80 transition-opacity"
                      >
                        Add
                      </button>
                    </div>
                    {Array.isArray(quizAnswers[3]) && quizAnswers[3].filter(a => typeof a === 'string' && !['Good listener', 'Funny', 'Non-judgmental', 'Similar interests', 'Asks questions', 'Chill vibe'].includes(a)).length > 0 && (
                      <div className="max-w-sm mx-auto flex flex-wrap gap-2">
                        {quizAnswers[3].filter(a => typeof a === 'string' && !['Good listener', 'Funny', 'Non-judgmental', 'Similar interests', 'Asks questions', 'Chill vibe'].includes(a)).map(opt => (
                          <button key={opt} onClick={() => handleQuizAnswer(3, opt, true)} className="px-4 py-2 rounded-full label-xs font-medium bg-[var(--color-accent)] text-white border border-[var(--color-accent)]">
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {quizSlide === 4 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Introvert / Extrovert / Ambivert</h3>
                <div className="space-y-6 max-w-sm mx-auto">
                  <div className="px-6 py-4 rounded-2xl bg-[#141414] border border-[#333]">
                    <div className="flex justify-between text-xs font-bold text-secondary mb-4">
                      <span>Introvert</span>
                      <span>Extrovert</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={quizAnswers[4] || 50}
                      onChange={(e) => handleQuizAnswer(4, parseInt(e.target.value))}
                      className="w-full h-2 bg-[#333] rounded-lg appearance-none cursor-pointer accent-[var(--color-accent)]"
                    />
                    <div className="text-sm font-bold text-[var(--color-accent)] mt-4">
                      {quizAnswers[4] < 35 ? 'Introvert' : quizAnswers[4] > 65 ? 'Extrovert' : 'Ambivert'}
                    </div>
                  </div>
                </div>
              </div>
            )}
            {quizSlide === 5 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Who starts conversations?</h3>
                <div className="flex flex-col gap-4 max-w-sm mx-auto w-full">
                  {['I usually start', 'Depends', 'Other person starts'].map(opt => (
                    <button key={opt} onClick={() => handleQuizAnswer(5, opt)} className={`px-6 py-4 rounded-2xl border transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-[0_10px_30px_rgba(123,44,191,0.3)] font-medium label-sm ${quizAnswers[5] === opt ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white' : 'bg-[#141414] border-[#333] text-primary hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)]'}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quizSlide === 6 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Red flags at parties 😄</h3>
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-3 justify-center max-w-2xl mx-auto">
                    {['Too loud', 'Fake vibes', 'Overly drunk', 'Pushy people', 'Small talk only', 'No boundaries'].map(opt => (
                      <button key={opt} onClick={() => handleQuizAnswer(6, opt, true)} className={`px-4 py-2 rounded-full label-xs font-medium transition-all ${Array.isArray(quizAnswers[6]) && quizAnswers[6].includes(opt) ? 'bg-red-500/20 text-red-300 border border-red-500/50' : 'bg-[#141414] border border-[#333] text-primary hover:border-red-500/50'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 pt-6 border-t border-[#333]">
                    <label className="text-xs uppercase font-bold tracking-widest text-secondary block mb-3">Add more</label>
                    <div className="flex gap-2 w-full max-w-sm mx-auto mb-3">
                      <input
                        type="text"
                        placeholder="What else?"
                        value={customInputs.q6}
                        onChange={(e) => handleTextInput(6, e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddCustomInput(6)}
                        className="flex-1 px-4 py-3 rounded-lg bg-[#141414] border border-[#333] text-primary placeholder-secondary focus:border-red-500/50 focus:outline-none transition-colors"
                      />
                      <button
                        onClick={() => handleAddCustomInput(6)}
                        className="px-4 py-3 rounded-lg bg-red-500/30 text-red-300 font-bold text-xs uppercase tracking-widest hover:opacity-80 transition-opacity border border-red-500/50"
                      >
                        Add
                      </button>
                    </div>
                    {Array.isArray(quizAnswers[6]) && quizAnswers[6].filter(a => typeof a === 'string' && !['Too loud', 'Fake vibes', 'Overly drunk', 'Pushy people', 'Small talk only', 'No boundaries'].includes(a)).length > 0 && (
                      <div className="max-w-sm mx-auto flex flex-wrap gap-2">
                        {quizAnswers[6].filter(a => typeof a === 'string' && !['Too loud', 'Fake vibes', 'Overly drunk', 'Pushy people', 'Small talk only', 'No boundaries'].includes(a)).map(opt => (
                          <button key={opt} onClick={() => handleQuizAnswer(6, opt, true)} className="px-4 py-2 rounded-full label-xs font-medium bg-red-500/20 text-red-300 border border-red-500/50">
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {quizSlide === 7 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Green flags in people</h3>
                <div className="flex flex-wrap gap-3 justify-center max-w-2xl mx-auto">
                  {['Kind', 'Funny', 'Curious', 'Respectful', 'Good listener', 'Interesting stories'].map(opt => (
                    <button key={opt} onClick={() => handleQuizAnswer(7, opt, true)} className={`px-4 py-2 rounded-full label-xs font-medium transition-all ${Array.isArray(quizAnswers[7]) && quizAnswers[7].includes(opt) ? 'bg-green-500/20 text-green-300 border border-green-500/50' : 'bg-[#141414] border border-[#333] text-primary hover:border-green-500/50'}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quizSlide === 8 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">What are you hoping to find?</h3>
                <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto w-full">
                  {['New friends', 'Great conversations', 'Unexpected connections', 'Just a fun night'].map(opt => (
                    <button key={opt} onClick={() => handleQuizAnswer(8, opt)} className={`px-4 py-6 rounded-2xl border transition-all duration-300 transform hover:-translate-y-1 shadow-lg hover:shadow-[0_10px_30px_rgba(123,44,191,0.3)] font-medium label-sm ${quizAnswers[8] === opt ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white' : 'bg-[#141414] border-[#333] text-primary hover:bg-[var(--color-accent)] hover:border-[var(--color-accent)]'}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {quizSlide === 9 && (
              <div className="space-y-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Any social boundaries?</h3>
                <div className="space-y-6 max-w-sm mx-auto">
                  <div className="flex gap-4 justify-center">
                    {['No', 'Yes'].map(opt => (
                      <button key={opt} onClick={() => handleBoundaryToggle(opt === 'Yes')} className={`flex-1 px-6 py-4 rounded-2xl border transition-all duration-300 ${quizAnswers[9]?.hasBoundaries === (opt === 'Yes') ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white' : 'bg-[#141414] border-[#333] text-primary hover:border-[var(--color-accent)]'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                  {quizAnswers[9]?.hasBoundaries && (
                    <div className="mt-6 pt-6 border-t border-[#333] space-y-4">
                      <div className="flex flex-wrap gap-3 justify-center">
                        {['Don\'t like physical touch', 'Need personal space', 'Prefer small groups', 'No drinking pressure'].map(opt => (
                          <button key={opt} onClick={() => handleBoundarySelect(opt)} className={`px-4 py-2 rounded-full label-xs font-medium transition-all ${quizAnswers[9]?.selected?.includes(opt) ? 'bg-[var(--color-accent)] text-white border border-[var(--color-accent)]' : 'bg-[#141414] border border-[#333] text-primary hover:border-[var(--color-accent)]'}`}>
                            {opt}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Anything else?"
                          value={customInputs.q9}
                          onChange={(e) => handleTextInput(9, e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddCustomInput(9)}
                          className="flex-1 px-4 py-3 rounded-lg bg-[#141414] border border-[#333] text-primary placeholder-secondary focus:border-[var(--color-accent)] focus:outline-none transition-colors text-sm"
                        />
                        <button
                          onClick={() => handleAddCustomInput(9)}
                          className="px-4 py-3 rounded-lg bg-[var(--color-accent)] text-white font-bold text-xs uppercase tracking-widest hover:opacity-80 transition-opacity"
                        >
                          Add
                        </button>
                      </div>
                      {Array.isArray(quizAnswers[9]?.selected) && quizAnswers[9].selected.filter(a => typeof a === 'string' && !['Don\'t like physical touch', 'Need personal space', 'Prefer small groups', 'No drinking pressure'].includes(a)).length > 0 && (
                        <div className="flex flex-wrap gap-3 justify-center">
                          {quizAnswers[9].selected.filter(a => typeof a === 'string' && !['Don\'t like physical touch', 'Need personal space', 'Prefer small groups', 'No drinking pressure'].includes(a)).map(opt => (
                            <button key={opt} onClick={() => handleBoundarySelect(opt)} className="px-4 py-2 rounded-full label-xs font-medium bg-[var(--color-accent)] text-white border border-[var(--color-accent)]">
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
            {quizSlide === 10 && (
              <div className="space-y-10">
                {submitError ? (
                  <>
                    <div className="flex gap-3 items-start text-red-400 bg-red-500/5 p-4 rounded border border-red-500/20">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <p className="text-sm">{submitError}</p>
                    </div>
                    <button onClick={() => { setSubmitError(''); setQuizSlide(9); }} className="px-6 py-3 border border-outline-variant hover:border-[var(--color-accent)] transition-colors text-xs font-bold uppercase tracking-widest text-primary">Go Back</button>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-16 h-16 text-[var(--color-accent)] mx-auto stroke-[1]" />
                    <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-accent)]">Vibe Checked.</h3>
                    <p className="text-secondary">Your application has been received. We'll match you with people who align with your vibe.</p>
                    {statusToken && (
                      <p className="text-xs text-secondary bg-[#0f0f0f] p-3 rounded border border-[#222] break-all">
                        <span className="font-bold">Status Token:</span> {statusToken}
                      </p>
                    )}
                    <div className="pt-4 space-y-3">
                      <button onClick={() => { setQuizSlide(1); setQuizAnswers({}); setFormData({ fullName: '', age: '', gender: '', email: '', profession: '', phone: '', socialProfile: '' }); setIsSubmitted(false); setStatusToken(''); }} className="block w-full px-6 py-3 border border-outline-variant hover:border-[var(--color-accent)] transition-colors text-xs font-bold uppercase tracking-widest text-primary">Submit Another Application</button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Quiz Navigation */}
            {quizSlide < 10 && (
              <div className="mt-16 flex justify-between items-center max-w-sm mx-auto w-full gap-3">
                <button onClick={prevSlide} disabled={quizSlide === 1} className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-secondary hover:text-[var(--color-accent)] disabled:opacity-30 transition-colors border border-secondary rounded">Back</button>
                <div className="text-xs font-bold text-secondary uppercase tracking-widest">{quizSlide} / 9</div>
                <button onClick={() => {
                  if (quizSlide === 9) {
                    const emptyBoundaries = !quizAnswers[9];
                    if (emptyBoundaries) {
                      handleBoundaryToggle(false);
                    }
                    handleQuizSubmit();
                  } else {
                    setQuizSlide((prev) => prev + 1);
                  }
                }} disabled={quizSlide === 9 && isSubmitting} className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-[var(--color-accent)] hover:opacity-80 disabled:opacity-50 transition-opacity border border-[var(--color-accent)] rounded">
                  {quizSlide === 9 ? (isSubmitting ? 'Submitting...' : 'Submit') : 'Next'}
                </button>
              </div>
            )}
          </FadeIn>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-secondary-container bg-surface py-16 md:py-24 mt-20">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8 px-8 md:px-20 max-w-7xl mx-auto w-full">
          <div className="text-[10px] uppercase tracking-[0.15em] font-medium text-secondary">
            © 2026 UNDRGROUND. LOCATED IN HYDERABAD.
          </div>
          <div className="flex gap-8">
            {['Privacy', 'Terms', 'Instagram', 'Contact'].map((link) => (
              <a
                key={link}
                href="#"
                className="text-[10px] uppercase tracking-[0.15em] font-medium text-secondary hover:text-primary underline underline-offset-8 transition-colors"
              >
                {link}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
