import { useState, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Link from '@mui/material/Link';
import CircularProgress from '@mui/material/CircularProgress';
import { supabase } from '../lib/supabase';
import { splitEventsByDate } from '../lib/eventDates';

interface EventLangContent {
  title: string;
  date: string;
  location: string;
  description: string;
  link_text: string;
}

interface EventRow {
  id: string;
  photo_url: string;
  link_url: string | null;
  photo_credit: string | null;
  photo_credit_url: string | null;
  photo_credit_icon: string;
  order_index: number;
  start_date: string | null;
  end_date: string | null;
  content: { en: EventLangContent; de: EventLangContent; ro: EventLangContent };
}

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Typography variant="h4" component="h2" id={id}
      sx={{
        mb: 4, color: '#ffffff', fontWeight: 600, fontSize: { xs: '1.6rem', md: '1.875rem' },
        display: 'flex', alignItems: 'center', gap: 2,
        '&::after': { content: '""', flex: 1, height: '1px', backgroundColor: 'rgba(255,255,255,0.3)' },
      }}>
      {children}
    </Typography>
  );
}

interface EventCardProps {
  event: EventRow;
  content: EventLangContent;
  /** Upcoming events get an accent border so they stand out from the archive. */
  highlighted: boolean;
  /** Only the first card on the page loads its photo with high priority. */
  priority: boolean;
}

function EventCard({ event, content: c, highlighted, priority }: EventCardProps) {
  return (
    <Box sx={{
      mb: 6, border: '1px solid rgba(255,255,255,0.4)', borderRadius: 2, p: { xs: 3, md: 4 },
      ...(highlighted && { borderColor: 'secondary.light', backgroundColor: 'rgba(255,255,255,0.06)' }),
    }}>
      {/* Photo */}
      <Box sx={{ width: '100%', maxWidth: 400, mb: 3 }}>
        <Box component="img" src={event.photo_url} alt={c.title}
          fetchPriority={priority ? 'high' : 'auto'}
          sx={{ width: '100%', borderRadius: 2, display: 'block', minHeight: 200, backgroundColor: 'rgba(255,255,255,0.08)' }} />
        {event.photo_credit && (
          event.photo_credit_url ? (
            <Link href={event.photo_credit_url} target="_blank" rel="noopener noreferrer" underline="none"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 1, px: 0.75, py: 0.25, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.35)', '&:hover': { backgroundColor: 'rgba(255,255,255,0.5)' } }}>
              <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,0.95)', lineHeight: 1 }}>{event.photo_credit_icon}</Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.95)' }}>by {event.photo_credit}</Typography>
            </Link>
          ) : (
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 1, px: 0.75, py: 0.25, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.35)' }}>
              <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,0.95)', lineHeight: 1 }}>{event.photo_credit_icon}</Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.95)' }}>by {event.photo_credit}</Typography>
            </Box>
          )
        )}
      </Box>

      {/* Text */}
      <Typography variant="h5" component="h3" sx={{ mb: 1, color: '#ffffff', fontWeight: 600 }}>
        {c.title}
      </Typography>
      <Typography variant="body2" sx={{ mb: 0.5, color: 'rgba(255,255,255,0.65)', fontStyle: 'italic' }}>
        {c.date}
      </Typography>
      <Typography variant="body2" sx={{ mb: 2.5, color: 'rgba(255,255,255,0.65)' }}>
        {c.location}
      </Typography>
      <Typography variant="body1" sx={{ mb: 2.5, color: 'rgba(255,255,255,0.85)', maxWidth: 680 }}>
        {c.description}
      </Typography>
      {event.link_url && (
        <Link href={event.link_url} target="_blank" rel="noopener noreferrer"
          sx={{ color: 'secondary.light', fontWeight: 500, textDecorationColor: 'rgba(196,149,106,0.5)' }}>
          {c.link_text} →
        </Link>
      )}
    </Box>
  );
}

function EventsPage() {
  const { t, i18n } = useTranslation('events');
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const lang = (i18n.language ?? 'en').split('-')[0] as 'en' | 'de' | 'ro';

  useEffect(() => {
    supabase
      .from('events')
      .select('*')
      .order('order_index')
      .then(({ data, error }) => {
        if (error) { console.error('events error:', error); setError(error.message); }
        else if (data) setEvents(data);
        setLoading(false);
      });
  }, []);

  // Rebuild JSON-LD whenever events load
  useEffect(() => {
    if (events.length === 0) return;
    const id = 'events-jsonld';
    let script = document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': events.map(ev => ({
        '@type': 'Event',
        name: ev.content?.en?.title ?? '',
        description: ev.content?.en?.description ?? '',
        url: ev.link_url ?? undefined,
        image: ev.photo_url ?? undefined,
        startDate: ev.start_date ?? undefined,
        endDate: ev.end_date ?? undefined,
        eventStatus: 'https://schema.org/EventScheduled',
        location: ev.content?.en?.location
          ? { '@type': 'Place', name: ev.content.en.location }
          : undefined,
        organizer: { '@type': 'Person', name: 'Manuela Klenke', url: 'https://manuelaklenke.com' },
        performer: { '@type': 'Person', name: 'Manuela Klenke' },
      })),
    });
    return () => { document.getElementById(id)?.remove(); };
  }, [events]);

  // Upcoming events move to "Past events" automatically once their (end) date is over.
  const { upcoming, past } = useMemo(() => splitEventsByDate(events), [events]);
  const firstEventId = (upcoming[0] ?? past[0])?.id;

  function getContent(event: EventRow): EventLangContent {
    return event.content?.[lang] ?? event.content?.en ?? { title: '', date: '', location: '', description: '', link_text: '' };
  }

  function renderCard(event: EventRow, highlighted: boolean) {
    return (
      <EventCard key={event.id} event={event} content={getContent(event)}
        highlighted={highlighted} priority={event.id === firstEventId} />
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
      <Container maxWidth="lg">
        <Box sx={{ backgroundColor: 'primary.main', px: { xs: 3, md: 6 }, pt: { xs: 4, md: 5 }, pb: 8 }}>
          <Typography variant="h2" component="h1" sx={{ mb: 6, color: '#ffffff', fontWeight: 700 }}>
            {t('heading')}
          </Typography>

          {error && (
            <Typography sx={{ color: '#ffcdd2', mb: 2 }}>Failed to load events: {error}</Typography>
          )}

          {loading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress sx={{ color: '#ffffff' }} />
            </Box>
          )}

          {!loading && !error && (
            <>
              <Box component="section" aria-labelledby="upcoming-events-heading" data-testid="upcoming-events">
                <SectionHeading id="upcoming-events-heading">{t('upcomingHeading')}</SectionHeading>
                {upcoming.length > 0 ? (
                  upcoming.map((event) => renderCard(event, true))
                ) : (
                  <Box data-testid="no-upcoming-events"
                    sx={{ mb: 6, border: '1px dashed rgba(255,255,255,0.35)', borderRadius: 2, p: { xs: 3, md: 4 } }}>
                    <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.8)', fontStyle: 'italic' }}>
                      {t('noUpcoming')}
                    </Typography>
                  </Box>
                )}
              </Box>

              {past.length > 0 && (
                <Box component="section" aria-labelledby="past-events-heading" data-testid="past-events" sx={{ mt: 2 }}>
                  <SectionHeading id="past-events-heading">{t('pastHeading')}</SectionHeading>
                  {past.map((event) => renderCard(event, false))}
                </Box>
              )}
            </>
          )}
        </Box>
      </Container>
    </Box>
  );
}

export default EventsPage;
