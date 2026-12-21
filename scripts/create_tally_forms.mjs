import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadTallyKey() {
  const envPath = path.join(ROOT, '.env');
  const txt = fs.readFileSync(envPath, 'utf8');
  const m = txt.match(/^\s*TALLY_API_KEY\s*=\s*(.+)\s*$/m);
  if (!m) throw new Error('TALLY_API_KEY not found in .env');
  return m[1].trim().replace(/^['"]|['"]$/g, '');
}

const uid = () => crypto.randomUUID();

function formTitle(title) {
  const id = uid();
  return {
    uuid: id,
    type: 'FORM_TITLE',
    groupUuid: id,
    groupType: 'TEXT',
    payload: { title, html: title }
  };
}

function heading2(html) {
  const id = uid();
  return {
    uuid: id,
    type: 'HEADING_2',
    groupUuid: id,
    groupType: 'HEADING_2',
    payload: { html }
  };
}

function paragraph(html) {
  const id = uid();
  return {
    uuid: id,
    type: 'TEXT',
    groupUuid: id,
    groupType: 'TEXT',
    payload: { html }
  };
}

function pageBreak() {
  const id = uid();
  return {
    uuid: id,
    type: 'PAGE_BREAK',
    groupUuid: id,
    groupType: 'PAGE_BREAK',
    payload: {}
  };
}

function shortTextQuestion(labelHtml, { isRequired = true, placeholder = '' } = {}) {
  const qGroup = uid();
  const inGroup = uid();
  return [
    {
      uuid: uid(),
      type: 'TITLE',
      groupUuid: qGroup,
      groupType: 'QUESTION',
      payload: { html: labelHtml }
    },
    {
      uuid: uid(),
      type: 'INPUT_TEXT',
      groupUuid: inGroup,
      groupType: 'INPUT_TEXT',
      payload: { isRequired, placeholder }
    }
  ];
}

function multipleChoiceQuestion(labelHtml, options, { isRequired = true } = {}) {
  const qGroup = uid();
  const optGroup = uid();
  const blocks = [
    {
      uuid: uid(),
      type: 'TITLE',
      groupUuid: qGroup,
      groupType: 'QUESTION',
      payload: { html: labelHtml }
    }
  ];
  options.forEach((text, index) => {
    blocks.push({
      uuid: uid(),
      type: 'MULTIPLE_CHOICE_OPTION',
      groupUuid: optGroup,
      groupType: 'MULTIPLE_CHOICE',
      payload: {
        text,
        index,
        isFirst: index === 0,
        isLast: index === options.length - 1,
        isRequired
      }
    });
  });
  return blocks;
}

function checkboxQuestion(labelHtml, options, { isRequired = false } = {}) {
  const qGroup = uid();
  const cbGroup = uid();
  const blocks = [
    {
      uuid: uid(),
      type: 'TITLE',
      groupUuid: qGroup,
      groupType: 'QUESTION',
      payload: { html: labelHtml }
    }
  ];
  options.forEach((text, index) => {
    blocks.push({
      uuid: uid(),
      type: 'CHECKBOX',
      groupUuid: cbGroup,
      groupType: 'CHECKBOXES',
      payload: {
        text,
        index,
        isFirst: index === 0,
        isLast: index === options.length - 1,
        isRequired
      }
    });
  });
  return blocks;
}

function linearScaleQuestion(
  labelHtml,
  { start = 1, end = 7, leftLabel = '', rightLabel = '', isRequired = true } = {}
) {
  const qGroup = uid();
  const scaleId = uid();
  const payload = {
    isRequired,
    start,
    end,
    step: 1,
    hasLeftLabel: Boolean(leftLabel),
    hasRightLabel: Boolean(rightLabel)
  };
  if (leftLabel) payload.leftLabel = leftLabel;
  if (rightLabel) payload.rightLabel = rightLabel;
  return [
    {
      uuid: uid(),
      type: 'TITLE',
      groupUuid: qGroup,
      groupType: 'QUESTION',
      payload: { html: labelHtml }
    },
    {
      uuid: scaleId,
      type: 'LINEAR_SCALE',
      groupUuid: scaleId,
      groupType: 'LINEAR_SCALE',
      payload
    }
  ];
}

// ---------------- 4 INDEPENDENT FORMS ----------------

const formsToCreate = [
  {
    key: 'consent',
    blocks: [
      formTitle('Houseplant Lab (Mr. Basil) — 1. Informed Consent'),
      paragraph(
        'Hi, thank you for participating! You will be asked to play a short tabletop plant-care game (<strong>Mr. Basil</strong>) and answer a brief series of questions about your experience. Completing the whole session will take <strong>around 15–20 minutes</strong>.'
      ),
      paragraph(
        '<strong>Data &amp; Privacy:</strong> Your responses and gameplay logs will be <strong>anonymized</strong> in our DT2140 course report and stored securely for <strong>at most 1 year</strong>, after which they will be deleted.'
      ),
      paragraph(
        '<strong>Voluntary Participation:</strong> Your participation is <strong>voluntary</strong>. You may pause or <strong>withdraw</strong> at any time without giving a reason, and your data will be deleted.'
      ),
      ...shortTextQuestion('Full Name', { isRequired: true, placeholder: 'First and last name' }),
      ...checkboxQuestion(
        'Study Participation Consent',
        ['I have read the information above and I agree to participate in this study.'],
        { isRequired: true }
      ),
      ...checkboxQuestion(
        'Recording &amp; Media Permissions (Optional — check all that apply)',
        [
          'I consent to being recorded (audio/video) for internal project analysis only.',
          'I consent to excerpts of my recording being used for our project presentation and published on YouTube.'
        ],
        { isRequired: false }
      )
    ]
  },

  {
    key: 'personal_data',
    blocks: [
      formTitle('Houseplant Lab (Mr. Basil) — 2. Pre-Study Background'),
      paragraph('A few quick anonymous questions before we start the warm-up (~30 seconds).'),
      ...shortTextQuestion('Participant ID (filled by experimenter)', {
        isRequired: true,
        placeholder: 'e.g., P01'
      }),
      ...multipleChoiceQuestion(
        'Which age group do you belong to?',
        ['Under 18', '18–21', '22–26', '27–32', '33–40', '41–50', '50+'],
        { isRequired: true }
      ),
      ...multipleChoiceQuestion(
        'Do you take care of houseplants at home?',
        ['No', 'One', 'More than one'],
        { isRequired: true }
      ),
      ...linearScaleQuestion('How comfortable are you following spoken English instructions?', {
        start: 1,
        end: 5,
        leftLabel: 'Not comfortable',
        rightLabel: 'Very comfortable',
        isRequired: true
      }),
      ...linearScaleQuestion(
        'How often do you use voice assistants or spoken interfaces (e.g., Siri, Alexa, voice navigation)?',
        {
          start: 1,
          end: 5,
          leftLabel: 'Never',
          rightLabel: 'Daily',
          isRequired: true
        }
      ),
      ...multipleChoiceQuestion(
        'Quick sensory check: Do you have any hearing, vision, or color-vision difficulties that could affect listening to audio, reading text on a screen, or distinguishing blue, yellow, and brown cubes?',
        ['No', 'Yes'],
        { isRequired: true }
      )
    ]
  },

  {
    key: 'post_condition',
    blocks: [
      // Page 1: Session Info
      formTitle('MR. BASIL! — 3. Post-Condition Survey'),
      heading2('Section 1 · Session Info'),
      paragraph('Please complete this short survey based on the round you JUST finished.'),
      ...shortTextQuestion('Participant ID', { isRequired: true, placeholder: 'e.g., P01' }),
      ...multipleChoiceQuestion(
        'How did Mr. Basil communicate with you in this round?',
        ['Speech (Voice from Phone)', 'Text (Written on Secondary Display)'],
        { isRequired: true }
      ),

      // Page 2: Raw NASA-TLX
      pageBreak(),
      heading2('Section 2 · Perceived Workload (NASA-TLX)'),
      paragraph('Rate how the round felt from 1 to 7:'),
      ...linearScaleQuestion(
        'Mental Demand: How mentally demanding was it to understand the prompts and decide which cubes to place?',
        { start: 1, end: 7, leftLabel: 'Very Low', rightLabel: 'Very High', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Physical Demand: How physically demanding was handling the cubes and looking between the displays?',
        { start: 1, end: 7, leftLabel: 'Very Low', rightLabel: 'Very High', isRequired: true }
      ),
      ...linearScaleQuestion('Temporal Demand: How hurried or rushed did the pace of the task feel?', {
        start: 1,
        end: 7,
        leftLabel: 'Very Low',
        rightLabel: 'Very High',
        isRequired: true
      }),
      ...linearScaleQuestion(
        'Performance: How successful were you in taking care of Mr. Basil during this round?',
        { start: 1, end: 7, leftLabel: 'Very Successful', rightLabel: 'Not Successful', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Effort: How hard did you have to work to complete the 5-day care routine accurately?',
        { start: 1, end: 7, leftLabel: 'Very Low', rightLabel: 'Very High', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Frustration: How confused, stressed, or irritated did you feel during this round?',
        { start: 1, end: 7, leftLabel: 'Very Low', rightLabel: 'Very High', isRequired: true }
      ),

      // Page 3: UEQ-S
      pageBreak(),
      heading2('Section 3 · User Experience (UEQ-S)'),
      paragraph('Rate this version between each pair of opposite words (1 = left word, 7 = right word):'),
      ...linearScaleQuestion('1. Obstructive vs. Supportive', {
        start: 1,
        end: 7,
        leftLabel: 'Obstructive',
        rightLabel: 'Supportive',
        isRequired: true
      }),
      ...linearScaleQuestion('2. Complicated vs. Easy', {
        start: 1,
        end: 7,
        leftLabel: 'Complicated',
        rightLabel: 'Easy',
        isRequired: true
      }),
      ...linearScaleQuestion('3. Inefficient vs. Efficient', {
        start: 1,
        end: 7,
        leftLabel: 'Inefficient',
        rightLabel: 'Efficient',
        isRequired: true
      }),
      ...linearScaleQuestion('4. Confusing vs. Clear', {
        start: 1,
        end: 7,
        leftLabel: 'Confusing',
        rightLabel: 'Clear',
        isRequired: true
      }),
      ...linearScaleQuestion('5. Boring vs. Exciting', {
        start: 1,
        end: 7,
        leftLabel: 'Boring',
        rightLabel: 'Exciting',
        isRequired: true
      }),
      ...linearScaleQuestion('6. Not interesting vs. Interesting', {
        start: 1,
        end: 7,
        leftLabel: 'Not interesting',
        rightLabel: 'Interesting',
        isRequired: true
      }),
      ...linearScaleQuestion('7. Conventional vs. Inventive', {
        start: 1,
        end: 7,
        leftLabel: 'Conventional',
        rightLabel: 'Inventive',
        isRequired: true
      }),
      ...linearScaleQuestion('8. Usual vs. Leading edge', {
        start: 1,
        end: 7,
        leftLabel: 'Usual',
        rightLabel: 'Leading edge',
        isRequired: true
      }),

      // Page 4: Mr. Basil Specific Experience
      pageBreak(),
      heading2('Section 4 · Mr. Basil Experience'),
      paragraph('How much do you agree with each statement for this round?'),
      ...linearScaleQuestion(
        'Memory &amp; Dose Clarity: "It was easy to remember which resources and how many cubes Mr. Basil needed without second-guessing."',
        { start: 1, end: 7, leftLabel: 'Strongly Disagree', rightLabel: 'Strongly Agree', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Attention Focus: "Following the prompts did NOT pull my attention away from Mr. Basil and the physical cubes."',
        { start: 1, end: 7, leftLabel: 'Strongly Disagree', rightLabel: 'Strongly Agree', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Emotional Connection: "In this mode, Mr. Basil felt alive and engaging to take care of."',
        { start: 1, end: 7, leftLabel: 'Strongly Disagree', rightLabel: 'Strongly Agree', isRequired: true }
      ),
      ...linearScaleQuestion(
        'Perceived Learning: "In this mode, I understood WHY Mr. Basil needed each resource at that time of day or growth stage."',
        { start: 1, end: 7, leftLabel: 'Strongly Disagree', rightLabel: 'Strongly Agree', isRequired: true }
      )
    ]
  },

  {
    key: 'final_comparison',
    blocks: [
      formTitle('MR. BASIL! — 4. Final Comparison'),
      paragraph('Now that you have tried both Speech and Text versions, please answer these quick final questions.'),
      ...shortTextQuestion('Participant ID', { isRequired: true, placeholder: 'e.g., P01' }),
      ...multipleChoiceQuestion(
        'Overall, which condition did you prefer?',
        ['Speech', 'Text', 'No preference'],
        { isRequired: true }
      ),
      ...multipleChoiceQuestion(
        'Which condition felt easier and faster to follow accurately?',
        ['Speech', 'Text', 'No preference'],
        { isRequired: true }
      ),
      ...multipleChoiceQuestion(
        'Which condition made Mr. Basil feel more expressive / enjoyable to care for?',
        ['Speech', 'Text', 'No preference'],
        { isRequired: true }
      ),
      ...multipleChoiceQuestion(
        'Which condition helped you learn plant-care knowledge better?',
        ['Speech', 'Text', 'No preference'],
        { isRequired: true }
      ),
      ...multipleChoiceQuestion(
        'Did this game teach you anything new—or remind you of something useful—about taking care of a basil plant?',
        [
          'Yes, I learned something new',
          'Yes, it reminded me of things I already knew',
          'Both',
          'Not really'
        ],
        { isRequired: true }
      ),
      ...shortTextQuestion('If yes, what stood out to you? (Optional)', {
        isRequired: false,
        placeholder: 'Optional 1-sentence note'
      })
    ]
  }
];

async function main() {
  const apiKey = loadTallyKey();
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const allowSet = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;
  const created = [];

  for (const form of formsToCreate) {
    if (allowSet && !allowSet.has(form.key)) continue;
    const res = await fetch('https://api.tally.so/forms', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'tally-version': '2025-02-01'
      },
      body: JSON.stringify({
        status: 'PUBLISHED',
        settings: {
          language: 'en',
          hasProgressBar: true
        },
        blocks: form.blocks
      })
    });

    const bodyText = await res.text();
    if (!res.ok) {
      console.error(`FAILED [${form.key}] HTTP ${res.status}:`, bodyText);
      process.exit(1);
    }
    const data = JSON.parse(bodyText);
    const shareUrl = `https://tally.so/r/${data.id}`;
    const editUrl = `https://tally.so/forms/${data.id}/edit`;
    created.push({ key: form.key, id: data.id, name: data.name, shareUrl, editUrl });
    console.log(`CREATED [${form.key}] -> ${shareUrl} (edit: ${editUrl})`);
  }

  console.log('\nALL_FORMS_JSON=' + JSON.stringify(created));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
