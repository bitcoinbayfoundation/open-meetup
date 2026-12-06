/**
 * The area pages of the volunteer intake (lib/portal/volunteer-form.ts): the
 * main-area answer adds that area's page to the form.
 */

import config from '@/site.config'
import type { AreaPage } from './volunteer-form'

const ORG = config.org.shortName

export const AREA_PAGES: AreaPage[] = [
  {
    id: 'area-social',
    area: 'Social media and content',
    title: 'Social media and content',
    description: `Posts, photos, video, and design that get ${ORG} in front of more people.`,
    questions: [
      {
        id: 'social_platforms',
        type: 'checkbox',
        title: 'Which platforms do you know well?',
        other: true,
        choices: ['X', 'Instagram', 'Nostr', 'Facebook', 'LinkedIn', 'TikTok', 'YouTube'],
      },
      {
        id: 'social_make',
        type: 'checkbox',
        title: 'What can you make?',
        required: true,
        other: true,
        choices: [
          'Posts and captions',
          'Graphics and flyers',
          'Event photos',
          'Short videos and reels',
          'Long-form video editing',
          'Newsletter or blog writing',
        ],
      },
      {
        id: 'social_link',
        type: 'text',
        title: 'Link to your work',
        help: 'Optional. A portfolio, a profile, or a post you are proud of.',
      },
    ],
  },
  {
    id: 'area-events',
    area: 'Events and meetups',
    title: 'Events and meetups',
    description: `Meetups across ${config.location.areaDescription}, plus the bigger events through the year.`,
    questions: [
      {
        id: 'events_jobs',
        type: 'checkbox',
        title: 'Which event jobs would you do?',
        required: true,
        choices: [
          'Work the door and check people in',
          'Set up and tear down',
          'Greet first-timers',
          'Take photos or video',
          'Host a meetup in a new area',
          'Help plan a big event',
        ],
      },
      {
        id: 'events_areas',
        type: 'text',
        title: 'Which neighborhoods or towns can you get to for meetups?',
      },
      {
        id: 'events_venue',
        type: 'text',
        title: 'Do you know a venue we could use?',
        help: 'Optional. A cafe, office, or community space that hosts groups.',
      },
    ],
  },
  {
    id: 'area-business',
    area: 'Business onboarding',
    title: 'Business onboarding',
    description: `Get local businesses accepting Bitcoin, welcome merchants already on the map into ${ORG}, and keep the map accurate.`,
    questions: [
      {
        id: 'business_work',
        type: 'checkbox',
        title: 'Which merchant work would you do?',
        required: true,
        choices: [
          'Pitch businesses that do not take Bitcoin yet',
          `Visit merchants already on the map and introduce ${ORG}`,
          'Verify map listings (visit, and buy something with sats if you can)',
        ],
      },
      {
        id: 'business_neighborhoods',
        type: 'text',
        title: 'Which neighborhoods can you cover?',
        required: true,
      },
      {
        id: 'business_own',
        type: 'text',
        title: 'Do you own or manage a business?',
        help: 'Optional. Business name, if you want help accepting Bitcoin there.',
      },
    ],
  },
  {
    id: 'area-outreach',
    area: 'Member outreach',
    title: 'Member outreach',
    description: 'Help new people find their place: welcome them, follow up, and bring them back.',
    questions: [
      {
        id: 'outreach_work',
        type: 'checkbox',
        title: 'Which outreach work would you do?',
        required: true,
        choices: [
          'Welcome new members and answer questions',
          'Follow up with first-timers after a meetup',
          'Bring friends to meetups',
          'Help people set up a wallet',
          'Answer questions in group chats',
        ],
      },
      {
        id: 'outreach_groups',
        type: 'text',
        title: 'Are you part of any groups we should reach?',
        help: 'Optional. Clubs, churches, veterans groups, professional groups, alumni networks.',
      },
    ],
  },
  {
    id: 'area-schools',
    area: 'School outreach',
    title: 'School outreach',
    description:
      'Put a beginner talk in front of students, teachers, and clubs at schools and colleges.',
    questions: [
      {
        id: 'schools_work',
        type: 'checkbox',
        title: 'Which school work would you do?',
        required: true,
        choices: [
          'Present a beginner talk to a class or club',
          'Help start a student Bitcoin club',
          'Connect us with teachers or administrators',
          'Mentor students',
        ],
      },
      {
        id: 'schools_connection',
        type: 'checkbox',
        title: 'What is your connection to education?',
        choices: [
          'Teacher or professor',
          'School staff or administrator',
          'Parent of a student',
          'Student',
          'None',
        ],
      },
      {
        id: 'schools_names',
        type: 'text',
        title: 'Which schools or colleges do you have a connection to?',
        help: 'Optional.',
      },
      {
        id: 'schools_background_check',
        type: 'mc',
        title:
          'Schools usually run a background check on volunteers. Are you willing to complete one?',
        required: true,
        choices: ['Yes, I am already cleared with a school district', 'Yes', 'No', 'Not sure'],
      },
    ],
  },
  {
    id: 'area-officials',
    area: 'Local officials',
    title: 'Local officials',
    description:
      'Show up where policy happens, report back, and build relationships with the people who make local rules.',
    questions: [
      {
        id: 'officials_work',
        type: 'checkbox',
        title: 'Which civic work would you do?',
        required: true,
        choices: [
          'Attend city council or county commission meetings and report back',
          'Track local bills and ordinances that touch Bitcoin or payments',
          'Speak during public comment',
          `Introduce ${ORG} to officials you know`,
          `Invite officials to ${ORG} events`,
        ],
      },
      {
        id: 'officials_governments',
        type: 'text',
        title: 'Which city councils, county boards, or school boards can you follow?',
      },
      {
        id: 'officials_known',
        type: 'text',
        title: 'Do you already know any officials or staff?',
        help: `Optional. Names and roles. Only the ${ORG} team sees this.`,
      },
    ],
  },
  {
    id: 'area-sponsors',
    area: 'Sponsors and fundraising',
    title: 'Sponsors and fundraising',
    description: 'Sponsors and donors fund the meetups, school visits, and merchant program.',
    questions: [
      {
        id: 'sponsors_work',
        type: 'checkbox',
        title: 'Which fundraising work would you do?',
        required: true,
        choices: [
          'Find sponsors for our bigger events',
          'Find items for a fundraiser auction',
          'Find in-kind sponsors (food, venues, printing)',
          'Recruit monthly supporters',
          'Research and write grants',
        ],
      },
      {
        id: 'sponsors_intros',
        type: 'paragraph',
        title: 'Which companies or people could you introduce us to?',
        help: `Optional. Only the ${ORG} team sees this.`,
      },
    ],
  },
  {
    id: 'area-teaching',
    area: 'Teaching and speaking',
    title: 'Teaching and speaking',
    description: `Education is the core of ${ORG}. Give a talk, run a workshop, or help people one on one.`,
    questions: [
      {
        id: 'teaching_topics',
        type: 'checkbox',
        title: 'Which topics can you teach?',
        required: true,
        other: true,
        choices: [
          'Bitcoin for beginners',
          'Wallets and self-custody',
          'Hardware wallets',
          'Privacy',
          'Running a node',
          'Lightning',
          'Bitcoin for business',
          'Sound money and economics',
          'Inheritance planning',
          'Taxes and accounting',
        ],
      },
      {
        id: 'teaching_formats',
        type: 'checkbox',
        title: 'Which formats?',
        required: true,
        choices: [
          'A talk at a meetup',
          'A hands-on workshop',
          'One-on-one help at meetups',
          'Written guides',
          'Speaker or panelist at a bigger event',
        ],
      },
      {
        id: 'teaching_link',
        type: 'text',
        title: 'Link to a past talk or something you wrote',
        help: 'Optional.',
      },
    ],
  },
]

export const AREAS = AREA_PAGES.map((p) => p.area)
