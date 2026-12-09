import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchClients, subscribeToSiteMedia, type ClientDto } from '../lib/api';
import { markHomeSectionReady } from '../lib/siteLoader';

type Client = ClientDto;

const splitIntoRows = (items: Client[], rowCount: number): Client[][] => {
  const rows: Client[][] = Array.from({ length: rowCount }, () => []);

  items.forEach((item, index) => {
    rows[index % rowCount].push(item);
  });

  return rows;
};

const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

interface ClientItemProps {
  name: string;
  logoUrl?: string;
}

const ClientItem: React.FC<ClientItemProps> = ({ name, logoUrl }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const showImg = Boolean(logoUrl && !imgFailed && !logoUrl.includes('temp-logo-link.example.com'));

  return (
    <div className="flex-shrink-0 group">
      <div className="px-6 py-3 md:py-4 rounded-2xl bg-[#0a1638]/65 backdrop-blur-md border border-blue-400/20 hover:bg-[#132b68]/70 hover:border-blue-300/40 transition-all duration-300 cursor-pointer hover:scale-105 shadow-lg hover:shadow-xl hover:shadow-blue-900/40">
        <div className="flex items-center gap-4 whitespace-nowrap">
          {showImg ? (
            <img
              src={logoUrl}
              alt={`${name} logo`}
              loading="lazy"
              decoding="async"
              width="64"
              height="64"
              className="h-14 w-14 md:h-16 md:w-16 rounded-2xl object-contain bg-white p-1.5"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <span
              className="inline-flex h-14 w-14 md:h-16 md:w-16 items-center justify-center rounded-2xl bg-blue-300/20 text-sm font-bold text-blue-100"
              title={name}
            >
              {getInitials(name)}
            </span>
          )}
          {name && (
            <span className="uppercase text-blue-100/75 group-hover:text-blue-100 tracking-wide text-xs md:text-sm font-semibold transition-colors duration-300">
              {name}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

interface ScrollingRowProps {
  clients: Client[];
  speed: 'slow' | 'normal' | 'fast';
}

const ScrollingRow: React.FC<ScrollingRowProps> = ({ clients, speed }) => {
  const [isHovered, setIsHovered] = useState(false);
  const marqueeClients = [...clients, ...clients, ...clients];

  // Determine animation duration based on speed
  const durations = {
    slow: '60s',
    normal: '50s',
    fast: '40s',
  };

  const animationDuration = durations[speed];

  const animationStyle = `
    @keyframes marquee-left-${speed} {
      0% {
        transform: translate3d(0, 0, 0);
      }
      100% {
        transform: translate3d(-33.333%, 0, 0);
      }
    }
  `;

  return (
    <>
      <style>{animationStyle}</style>
      <div
        className="w-full overflow-hidden py-3 group/row"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
          maskImage: 'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
        }}
      >
        {/* Scrolling container */}
        <div
          className="flex w-max max-w-none flex-nowrap gap-4 pl-8 pr-4"
          style={{
            animation: `marquee-left-${speed} ${animationDuration} linear infinite`,
            animationPlayState: isHovered ? 'paused' : 'running',
            WebkitUserSelect: 'none',
            userSelect: 'none',
            willChange: 'transform',
          }}
        >
          {/* Tripled set keeps track > 300% viewport for seamless no-gap looping */}
          {marqueeClients.map((client, index) => (
            <ClientItem
              key={`${client.id}-marquee-${index}`}
              name={client.name}
              logoUrl={client.logoUrl}
            />
          ))}
        </div>
      </div>
    </>
  );
};

interface ClientsModalPanelProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
}

interface ClientLogoProps {
  name: string;
  logoUrl?: string;
}

const ClientLogo: React.FC<ClientLogoProps> = ({ name, logoUrl }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed && !logoUrl.includes('temp-logo-link.example.com')) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        loading="lazy"
        className="h-20 w-full max-w-[112px] md:h-24 md:max-w-[128px] mb-3 rounded-2xl object-contain bg-white px-3 py-2 shadow-sm"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className="mb-3 inline-flex h-20 w-full max-w-[112px] md:h-24 md:max-w-[128px] items-center justify-center rounded-2xl bg-blue-300/20 text-lg font-bold text-blue-100"
      title={name}
    >
      {getInitials(name)}
    </div>
  );
};

const ClientsModalPanel: React.FC<ClientsModalPanelProps> = ({ isOpen, onClose, clients }) => {
  const [activeCategory, setActiveCategory] = React.useState('All');

  React.useEffect(() => {
    if (!isOpen) setActiveCategory('All');
  }, [isOpen]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const allCategories = ['All', ...Array.from(new Set(clients.map(c => c.category)))];
  const filteredClients = activeCategory === 'All'
    ? clients
    : clients.filter(c => c.category === activeCategory);

  const modalContent = (
    <>
      <div
        className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[90] transition-opacity duration-300"
        onClick={onClose}
        style={{
          animation: isOpen ? 'fade-in 0.3s ease-out' : 'fade-out 0.3s ease-in',
        }}
      />

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes fade-out {
          from { opacity: 1; }
          to { opacity: 0; }
        }

        @keyframes modal-scale-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>

      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 pointer-events-none"
        onClick={onClose}
      >
        <div
          className="bg-gradient-to-b from-slate-900/95 to-slate-950 border border-blue-500/20 rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden pointer-events-auto shadow-2xl shadow-blue-950/50"
          onClick={(e) => e.stopPropagation()}
          style={{
            animation: 'modal-scale-in 0.3s ease-out',
          }}
        >
          <div className="relative border-b border-blue-500/20 p-6 md:p-8 flex items-center justify-between">
            <div>
              <h3 className="text-2xl md:text-3xl font-bold text-white">All Clients</h3>
            </div>

            <button
              onClick={onClose}
              className="absolute top-6 right-6 md:top-8 md:right-8 w-10 h-10 flex items-center justify-center rounded-full hover:bg-blue-500/10 transition-colors duration-200 text-slate-400 hover:text-blue-300"
              aria-label="Close modal"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Category Filter Dropdown */}
          <div className="px-4 sm:px-6 md:px-8 py-4 border-b border-blue-500/20 bg-slate-900/50">
            <div className="max-w-sm">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                Filter by Category
              </label>
              <div className="relative">
                <select
                  value={activeCategory}
                  onChange={(e) => setActiveCategory(e.target.value)}
                  className="w-full appearance-none rounded-2xl border border-blue-400/25 bg-slate-900/90 px-4 py-3 pr-12 text-sm font-medium text-slate-200 outline-none transition-all duration-200 hover:border-blue-400/45 focus:border-blue-400/60 focus:ring-2 focus:ring-blue-500/20"
                >
                  {allCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <svg
                  className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          <div className="overflow-y-auto max-h-[calc(90vh-260px)]">
            <div className="p-4 sm:p-6 md:p-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {filteredClients.map((client, index) => (
                  <div
                    key={client.id}
                    className="group"
                    style={{
                      animation: `fade-in 0.3s ease-out ${index * 0.02}s both`,
                    }}
                  >
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-800/30 backdrop-blur-sm border border-blue-500/20 hover:bg-blue-500/10 hover:border-blue-400/40 transition-all duration-300 cursor-pointer hover:scale-[1.03] min-h-[220px] h-full flex flex-col items-center justify-start text-center group-hover:shadow-lg group-hover:shadow-blue-500/20">
                      <ClientLogo
                        name={client.name}
                        logoUrl={client.logoUrl}
                      />
                      <div className="mt-2 w-full">
                        <p className="text-slate-300 group-hover:text-blue-300 font-semibold text-sm sm:text-base leading-snug tracking-wide transition-colors duration-200 line-clamp-2 min-h-[2.75rem] flex items-center justify-center">
                          {client.name}
                        </p>
                        <p className="text-slate-500 text-xs sm:text-sm mt-1 leading-relaxed line-clamp-2 min-h-[2.5rem]">
                          {client.category}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return createPortal(modalContent, document.body);
};

const Clients: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientsList, setClientsList] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadClients = () => {
      fetchClients()
        .then((data) => {
          if (active) setClientsList(data.clients ?? []);
          markHomeSectionReady(
            'clients',
            (data.clients ?? []).slice(0, 12).map((c) => c.logoUrl),
          );
        })
        .catch(() => {
          if (active) setClientsList([]);
          markHomeSectionReady('clients');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    loadClients();
    const unsubscribe = subscribeToSiteMedia(loadClients, ['clients']);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const dynamicRows = useMemo(() => splitIntoRows(clientsList, 3), [clientsList]);

  return (
    <section className="relative left-1/2 right-1/2 w-screen -translate-x-1/2 py-16 overflow-hidden bg-[#050b1f]">
      {/* Dark blue ambient layers */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(180deg,#050b1f_0%,#071235_50%,#050b1f_100%)]" />
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_45%,rgba(59,130,246,0.14)_0%,transparent_60%)]" />

      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-8 text-center">
          {/* <div className="section-label mb-3">Our Clients</div> */}
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight">
            Trusted by Industry Leaders
          </h2>

          {/* Gradient underline accent */}
          <div className="flex justify-center items-center gap-2">
            <div className="h-1 w-12 bg-gradient-to-r from-transparent to-blue-400/35 rounded-full" />
            <div className="h-1 w-12 bg-gradient-to-r from-blue-400/35 via-cyan-300/25 to-blue-400/15 rounded-full" />
            <div className="h-1 w-12 bg-gradient-to-l from-transparent to-blue-400/35 rounded-full" />
          </div>
        </div>

        {/* Scrolling Rows */}
        {clientsList.length > 0 ? (
          <div className="mb-8 w-full">
            {/* Row 1 - always visible */}
            <div className="relative">
              <ScrollingRow clients={dynamicRows[0] ?? []} speed="normal" />
            </div>

            {/* Row 2 - hidden on very small screens */}
            <div className="relative hidden sm:block">
              <ScrollingRow clients={dynamicRows[1] ?? []} speed="slow" />
            </div>

            {/* Row 3 - desktop only */}
            <div className="relative hidden lg:block">
              <ScrollingRow clients={dynamicRows[2] ?? []} speed="fast" />
            </div>
          </div>
        ) : loading ? (
          <div className="mb-8 flex justify-center gap-4 overflow-hidden px-4">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-20 w-52 flex-shrink-0 rounded-2xl border border-blue-400/20 skeleton-shimmer"
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-sm text-blue-200/60">
            No client logos available.
          </div>
        )}

        {/* CTA Button */}
        <div className="flex justify-center mt-8">
          <button
            onClick={() => setIsModalOpen(true)}
            className="group px-8 py-4 rounded-full border border-blue-400/30 hover:border-cyan-300/70 text-blue-50 font-semibold tracking-wide uppercase text-sm transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-blue-900/40 backdrop-blur-sm hover:bg-blue-500/15"
          >
            View All Clients
            <span className="inline-block ml-2 group-hover:translate-x-1 transition-transform duration-300">
              →
            </span>
          </button>
        </div>
      </div>

      {/* Modal */}
      <ClientsModalPanel
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        clients={clientsList}
      />
    </section>
  );
};

export default Clients;
