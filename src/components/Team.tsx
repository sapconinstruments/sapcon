import { useEffect, useState } from 'react';
import { fetchTeam, subscribeToSiteMedia, type TeamMemberDto } from '../lib/api';
import { markHomeSectionReady } from '../lib/siteLoader';
import { ShimmerImage, TeamGridSkeleton } from './SiteSkeleton';

export default function Team() {
  const [teamList, setTeamList] = useState<TeamMemberDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadTeam = () => {
      fetchTeam()
        .then((data) => {
          if (active) setTeamList(data.team ?? []);
          markHomeSectionReady('team', (data.team ?? []).map((m) => m.image));
        })
        .catch(() => {
          if (active) setTeamList([]);
          markHomeSectionReady('team');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    loadTeam();
    const unsubscribe = subscribeToSiteMedia(loadTeam, ['site_content']);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <section id="team" className="relative ambient-bg py-20 lg:py-28 overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">

        {/* Header */}
        <div className="text-center mb-16 fade-up">
          {/* <div className="section-label mb-3">Meet Our Team</div> */}
          <h2 className="text-4xl lg:text-5xl font-bold text-[#050B1F] mb-4">
            The Minds Behind the{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #4A6CF7, #06B6D4)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Precision
            </span>
          </h2>
          <p className="text-gray-500 text-lg max-w-xl mx-auto">
            Our diverse team of engineers, researchers and industry experts are dedicated to pushing the boundaries of industrial automation.
          </p>
        </div>

        {/* Team Grid */}
        {loading ? (
          <TeamGridSkeleton />
        ) : teamList.length === 0 ? (
          <div className="text-center py-12 text-sm text-gray-500">No leadership profiles available.</div>
        ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-12 max-w-6xl mx-auto">
          {teamList.map((member, i) => (
            <div
              key={member.name}
              className="fade-up visible group relative flex flex-col items-center hover:-translate-y-2 transition-all duration-300 max-w-[340px] mx-auto w-full rounded-2xl overflow-hidden border border-[#06B6D4]/40 shadow-[0_0_20px_rgba(6,182,212,0.15)] hover:shadow-[0_0_30px_rgba(6,182,212,0.4)]"
              style={{ transitionDelay: `${i * 0.1}s`, background: 'linear-gradient(160deg, #0D1438 0%, #0A0F2C 100%)' }}
            >
              {/* Image Container with Diagonal Cut */}
              <div
                className="w-full h-72 md:h-80 overflow-hidden bg-[#08102A] flex items-center justify-center"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 88%, 0 100%)' }}
              >
                {member.image ? (
                  <ShimmerImage
                    loading="lazy"
                    src={member.image}
                    alt={member.name}
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover object-top transition-all duration-500 scale-100 group-hover:scale-105"
                    decoding="async"
                    width="400"
                    height="400"
                  />
                ) : (
                  <span className="text-3xl font-bold text-[#06B6D4]">
                    {member.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              {/* Text Content */}
              <div className="flex flex-col items-center pt-2 pb-8 px-8 text-center w-full relative z-10 -mt-2">
                <h3 className="text-white text-xl font-bold mb-3">
                  {member.name}
                </h3>

                {/* Cyan Separator Line */}
                <div className="w-12 h-[2px] bg-[#06B6D4] mb-4 shadow-[0_0_8px_#06B6D4]"></div>

                <div className="text-[#06B6D4] text-xs font-bold uppercase tracking-wider mb-3">
                  {member.role}
                </div>

                <p className="text-gray-400 text-sm leading-relaxed mb-8">
                  {member.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
        )}

      </div>
    </section>
  );
}
