'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  FormControl,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { normalizeText } from '@/lib/utils';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import PopupMessage from '@/components/PopupMessage';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import Container from '../../../menu';
import styles from '@/app/manage.module.sass';

type ApplyScope = 'subject' | 'description' | 'both';
type FontFamily = 'neo' | 'pre' | 'sans' | 'serif' | 'ham';

type BlogFontRow = {
  subject_font_family: FontFamily | null;
  subject_letter_spacing: number | null;
  subject_line_height: number | null;
  description_font_family: FontFamily | null;
  description_letter_spacing: number | null;
  description_line_height: number | null;
  description_font_size: number | null;
  description_margin: number | null;
};

export type BlogFontResponse = { blog?: BlogFontRow; error?: string };

const SUBJECT_FONT_OPTIONS: Array<{ label: string; value: FontFamily | '' }> = [
  { label: '나눔 스퀘어 네오 (기본 서체)', value: 'neo' },
  { label: '프리텐다드', value: 'pre' },
  { label: '노토 산스/본고딕', value: 'sans' },
  { label: '노토 세리프/본명조', value: 'serif' },
  { label: '함렛', value: 'ham' },
];

const DESCRIPTION_FONT_OPTIONS: Array<{ label: string; value: FontFamily | '' }> = [
  { label: '나눔 스퀘어 네오', value: 'neo' },
  { label: '프리텐다드 (기본 서체)', value: 'pre' },
  { label: '노토 산스/본고딕', value: 'sans' },
  { label: '노토 세리프/본명조', value: 'serif' },
  { label: '함렛', value: 'ham' },
];

const LETTER_SPACING_OPTIONS: Array<{ label: string; value: number | '' }> = [
  { label: '좁게', value: -0.075 },
  { label: '기본', value: -0.005 },
  { label: '넓게', value: 0.7 },
];

const LINE_HEIGHT_OPTIONS: Array<{ label: string; value: number | '' }> = [
  { label: '좁게', value: 1.2 },
  { label: '기본', value: 1.5 },
  { label: '넓게', value: 1.7 },
];

const FONT_SIZE_OPTIONS: Array<{ label: string; value: number | '' }> = [
  { label: '작게', value: 14 },
  { label: '기본', value: 16 },
  { label: '크게', value: 18 },
];

const MARGIN_OPTIONS: Array<{ label: string; value: number | '' }> = [
  { label: '작게', value: 14 },
  { label: '기본', value: 16 },
  { label: '크게', value: 18 },
];

type OptProps = { initialData: BlogFontResponse | null; initialError: string };

export default function Opt({ initialData, initialError }: OptProps) {
  const params = useParams();
  const siteName = normalizeText(params.siteName);

  const blog = initialData?.blog;
  const hasSubject =
    blog?.subject_font_family !== null || blog?.subject_letter_spacing !== null || blog?.subject_line_height !== null;
  const hasDescription =
    blog?.description_font_family !== null ||
    blog?.description_letter_spacing !== null ||
    blog?.description_line_height !== null ||
    blog?.description_font_size !== null ||
    blog?.description_margin !== null;
  const [applyScope, setApplyScope] = useState<ApplyScope>(
    hasSubject ? (hasDescription ? 'both' : 'subject') : hasDescription ? 'description' : 'subject',
  );
  const initialSubjectFontFamily = blog?.subject_font_family ?? 'neo';
  const initialSubjectLetterSpacing = blog?.subject_letter_spacing ?? -0.005;
  const initialSubjectLineHeight = blog?.subject_line_height ?? 1.5;
  const initialDescriptionFontFamily = blog?.description_font_family ?? 'pre';
  const initialDescriptionLetterSpacing = blog?.description_letter_spacing ?? -0.005;
  const initialDescriptionLineHeight = blog?.description_line_height ?? 1.5;
  const initialDescriptionFontSize = blog?.description_font_size ?? 14;
  const initialDescriptionMargin = blog?.description_margin ?? 16;
  const [subjectFontFamily, setSubjectFontFamily] = useState<FontFamily | ''>(
    SUBJECT_FONT_OPTIONS.some((option) => option.value === initialSubjectFontFamily) ? initialSubjectFontFamily : 'neo',
  );
  const [subjectLetterSpacing, setSubjectLetterSpacing] = useState<number | ''>(
    LETTER_SPACING_OPTIONS.some((option) => option.value === initialSubjectLetterSpacing)
      ? initialSubjectLetterSpacing
      : -0.005,
  );
  const [subjectLineHeight, setSubjectLineHeight] = useState<number | ''>(
    LINE_HEIGHT_OPTIONS.some((option) => option.value === initialSubjectLineHeight) ? initialSubjectLineHeight : 1.5,
  );
  const [descriptionFontFamily, setDescriptionFontFamily] = useState<FontFamily | ''>(
    DESCRIPTION_FONT_OPTIONS.some((option) => option.value === initialDescriptionFontFamily)
      ? initialDescriptionFontFamily
      : 'pre',
  );
  const [descriptionLetterSpacing, setDescriptionLetterSpacing] = useState<number | ''>(
    LETTER_SPACING_OPTIONS.some((option) => option.value === initialDescriptionLetterSpacing)
      ? initialDescriptionLetterSpacing
      : -0.005,
  );
  const [descriptionLineHeight, setDescriptionLineHeight] = useState<number | ''>(
    LINE_HEIGHT_OPTIONS.some((option) => option.value === initialDescriptionLineHeight)
      ? initialDescriptionLineHeight
      : 1.5,
  );
  const [descriptionFontSize, setDescriptionFontSize] = useState<number | ''>(
    FONT_SIZE_OPTIONS.some((option) => option.value === initialDescriptionFontSize) ? initialDescriptionFontSize : 16,
  );
  const [descriptionMargin, setDescriptionMargin] = useState<number | ''>(
    MARGIN_OPTIONS.some((option) => option.value === initialDescriptionMargin) ? initialDescriptionMargin : 16,
  );
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const subjectPayload = useMemo(() => {
    if (applyScope === 'description') {
      return {
        subjectFontFamily: null,
        subjectLetterSpacing: null,
        subjectLineHeight: null,
      };
    }

    return {
      subjectFontFamily: subjectFontFamily || null,
      subjectLetterSpacing: subjectLetterSpacing === '' ? null : subjectLetterSpacing,
      subjectLineHeight: subjectLineHeight === '' ? null : subjectLineHeight,
    };
  }, [applyScope, subjectFontFamily, subjectLetterSpacing, subjectLineHeight]);

  const descriptionPayload = useMemo(() => {
    if (applyScope === 'subject') {
      return {
        descriptionFontFamily: null,
        descriptionLetterSpacing: null,
        descriptionLineHeight: null,
        descriptionFontSize: null,
        descriptionMargin: null,
      };
    }

    return {
      descriptionFontFamily: descriptionFontFamily || null,
      descriptionLetterSpacing: descriptionLetterSpacing === '' ? null : descriptionLetterSpacing,
      descriptionLineHeight: descriptionLineHeight === '' ? null : descriptionLineHeight,
      descriptionFontSize: descriptionFontSize === '' ? null : descriptionFontSize,
      descriptionMargin: descriptionMargin === '' ? null : descriptionMargin,
    };
  }, [
    applyScope,
    descriptionFontFamily,
    descriptionLetterSpacing,
    descriptionLineHeight,
    descriptionFontSize,
    descriptionMargin,
  ]);

  async function handleSubmit() {
    if (isSubmitting) {
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/manage/design/blog/fonts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          applyScope,
          ...subjectPayload,
          ...descriptionPayload,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '기본 서체 설정 저장에 실패했습니다.');
      }

      setSuccessMessage('적용되었습니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '기본 서체 설정 저장에 실패했습니다.');
      } else {
        setErrorMessage('기본 서체 설정 저장에 실패했습니다.');
      }
      setIsErrorDialogOpen(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container pageTitle="블로그 디자인 설정" pageBack={`/${siteName}/manage`} menu="design">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']}`}>
          <FormErrorDialog
            open={isErrorDialogOpen}
            title={null}
            messages={errorMessage ? [errorMessage] : []}
            onClose={() => setIsErrorDialogOpen(false)}
          />
          <Stack
            component="form"
            gap={3}
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
          >
            <div className={`paper ${styles.paper}`}>
              <FormControl>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  적용 범위
                </Typography>
                <RadioGroup
                  row
                  value={applyScope}
                  onChange={(event) => setApplyScope(event.target.value as ApplyScope)}
                >
                  <FormControlLabel value="subject" control={<Radio />} label="제목" />
                  <FormControlLabel value="description" control={<Radio />} label="본문" />
                  <FormControlLabel value="both" control={<Radio />} label="제목+본문" />
                </RadioGroup>
              </FormControl>
            </div>

            {(applyScope === 'subject' || applyScope === 'both') && (
              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  제목
                </Typography>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label" variant="body2" sx={{ mb: 1 }}>
                    서체
                  </Typography>
                  <Select
                    size="small"
                    value={subjectFontFamily}
                    onChange={(event) => setSubjectFontFamily(event.target.value as FontFamily | '')}
                    labelId="manage-design-blog-fonts-field-label"
                  >
                    {SUBJECT_FONT_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-2" variant="body2" sx={{ mb: 1 }}>
                    자간
                  </Typography>
                  <Select
                    size="small"
                    value={subjectLetterSpacing}
                    onChange={(event) => setSubjectLetterSpacing(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-2"
                  >
                    {LETTER_SPACING_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-3" variant="body2" sx={{ mb: 1 }}>
                    행간
                  </Typography>
                  <Select
                    size="small"
                    value={subjectLineHeight}
                    onChange={(event) => setSubjectLineHeight(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-3"
                  >
                    {LINE_HEIGHT_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </div>
            )}

            {(applyScope === 'description' || applyScope === 'both') && (
              <div className={`paper ${styles.paper}`}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  본문
                </Typography>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-4" variant="body2" sx={{ mb: 1 }}>
                    서체
                  </Typography>
                  <Select
                    size="small"
                    value={descriptionFontFamily}
                    onChange={(event) => setDescriptionFontFamily(event.target.value as FontFamily | '')}
                    labelId="manage-design-blog-fonts-field-label-4"
                  >
                    {DESCRIPTION_FONT_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-5" variant="body2" sx={{ mb: 1 }}>
                    크기
                  </Typography>
                  <Select
                    size="small"
                    value={descriptionFontSize}
                    onChange={(event) => setDescriptionFontSize(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-5"
                  >
                    {FONT_SIZE_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-6" variant="body2" sx={{ mb: 1 }}>
                    자간
                  </Typography>
                  <Select
                    size="small"
                    value={descriptionLetterSpacing}
                    onChange={(event) => setDescriptionLetterSpacing(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-6"
                  >
                    {LETTER_SPACING_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-7" variant="body2" sx={{ mb: 1 }}>
                    행간
                  </Typography>
                  <Select
                    size="small"
                    value={descriptionLineHeight}
                    onChange={(event) => setDescriptionLineHeight(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-7"
                  >
                    {LINE_HEIGHT_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <Typography id="manage-design-blog-fonts-field-label-8" variant="body2" sx={{ mb: 1 }}>
                    마진
                  </Typography>
                  <Select
                    size="small"
                    value={descriptionMargin}
                    onChange={(event) => setDescriptionMargin(event.target.value as number | '')}
                    labelId="manage-design-blog-fonts-field-label-8"
                  >
                    {MARGIN_OPTIONS.map((option) => (
                      <MenuItem key={option.label} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </div>
            )}

            {isMobile ? (
              <div className={`${styles['button-top']} ${styles['button-action']}`}>
                <button type="submit" className={`button ${styles.button}`} disabled={isSubmitting}>
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  저장
                </button>
              </div>
            ) : (
              <Stack direction="row" justifyContent="flex-end">
                <button type="submit" className="button medium submit" disabled={isSubmitting}>
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  적용하기
                </button>
              </Stack>
            )}

            {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
            <PopupMessage
              open={Boolean(successMessage)}
              message={successMessage}
              onClose={() => setSuccessMessage('')}
            />
          </Stack>
        </div>
      </div>
    </Container>
  );
}
