import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, HeartHandshake, Mic, FileText, ShieldCheck, Menu, X } from 'lucide-react';

interface HeaderProps {
  currentTab: 'home' | 'voice' | 'sign' | 'responsible-ai' | 'privacy';
  onSelectTab: (tab: 'home' | 'voice' | 'sign' | 'responsible-ai' | 'privacy') => void;
}

export const Header: React.FC<HeaderProps> = ({ currentTab, onSelectTab }) => {
  const { t, i18n } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    i18n.changeLanguage(e.target.value);
  };

  const navItems = [
    { id: 'home' as const, label: t('nav.home'), icon: FileText },
    { id: 'voice' as const, label: t('nav.voiceMode'), icon: Mic },
    { id: 'sign' as const, label: t('nav.signMode'), icon: HeartHandshake },
    { id: 'responsible-ai' as const, label: t('nav.responsibleAi'), icon: ShieldCheck },
  ];

  const handleNavClick = (tab: 'home' | 'voice' | 'sign' | 'responsible-ai' | 'privacy') => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="bg-paper-card border-b border-paper-border sticky top-0 z-40 transition-colors shadow-sm">
      <div className="max-w-content mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[72px]">
          {/* Logo & Application Title */}
          <button
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-3.5 text-left focus-ring rounded-xl p-1 -ml-1 group"
            aria-label="MediScan home"
          >
            <div className="w-11 h-11 rounded-xl bg-brand text-white flex items-center justify-center font-bold text-lg shadow-sm group-hover:bg-brand-hover transition-colors">
              MS
            </div>
            <div className="flex flex-col">
              <span className="text-xl sm:text-2xl font-bold font-heading text-ink tracking-tight leading-none">
                {t('app.title')}
              </span>
              <span className="text-xs sm:text-sm text-ink-muted font-medium mt-1">
                {t('app.subtitle')}
              </span>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-base font-medium transition-all flex items-center gap-2 focus-ring ${
                    isActive
                      ? 'bg-brand-light text-brand font-semibold border border-brand-sage'
                      : 'text-ink-muted hover:text-ink hover:bg-paper-elevated'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-brand' : 'text-ink-muted'}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Area: Language Switcher + Mobile Toggle */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-paper-elevated border border-paper-border rounded-xl px-3 py-2 min-h-[44px]">
              <Globe className="w-4 h-4 text-brand flex-shrink-0" aria-hidden="true" />
              <label htmlFor="language-select" className="sr-only">
                Select language
              </label>
              <select
                id="language-select"
                value={i18n.language}
                onChange={handleLanguageChange}
                className="bg-transparent text-sm font-semibold text-ink focus:outline-none cursor-pointer pr-1"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>

            {/* Mobile Hamburger Toggle Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden touch-target flex items-center justify-center p-2 rounded-xl border border-paper-border text-ink-muted hover:text-ink hover:bg-paper-elevated focus-ring"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-paper-border bg-paper-card px-4 py-3 space-y-1 shadow-lg">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl text-left text-base font-medium flex items-center gap-3 transition-colors ${
                  isActive
                    ? 'bg-brand-light text-brand font-semibold border border-brand-sage'
                    : 'text-ink hover:bg-paper-elevated'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-brand' : 'text-ink-muted'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
