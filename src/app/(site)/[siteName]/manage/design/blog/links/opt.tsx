'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { closestCenter, DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import CloseIcon from '@mui/icons-material/Close';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import FacebookIcon from '@mui/icons-material/Facebook';
import GitHubIcon from '@mui/icons-material/GitHub';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import PinterestIcon from '@mui/icons-material/Pinterest';
import XIcon from '@mui/icons-material/X';
import YouTubeIcon from '@mui/icons-material/YouTube';
import { Box, IconButton, InputAdornment, Stack, TextField, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import { normalizeText } from '@/lib/utils';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import Container from '../../../menu';
import styles from '@/app/manage.module.sass';

type ServiceValue = 'Facebook' | 'GitHub' | 'Instagram' | 'LinkedIn' | 'Pinterest' | 'X' | 'YouTube';

type LinkItem = {
  localId: string;
  id: string | null;
  service: ServiceValue | '';
  account: string;
};

export type LinkResponse = {
  links: {
    id: string;
    service: ServiceValue;
    account: string;
    sort_order: number;
    blog_id: string;
  }[];
};

const SERVICE_OPTIONS: {
  value: ServiceValue;
  label: string;
  prefix: string;
  Icon: typeof FacebookIcon;
}[] = [
  { value: 'Facebook', label: '페이스북', prefix: 'https://facebook.com/', Icon: FacebookIcon },
  { value: 'GitHub', label: '깃헙', prefix: 'https://github.com/', Icon: GitHubIcon },
  { value: 'Instagram', label: '인스타그램', prefix: 'https://instagram.com/', Icon: InstagramIcon },
  { value: 'LinkedIn', label: '링크드인', prefix: 'https://linkedin.com/in/', Icon: LinkedInIcon },
  { value: 'Pinterest', label: '핀터레스트', prefix: 'https://pinterest.com/', Icon: PinterestIcon },
  { value: 'X', label: '엑스(트위터)', prefix: 'https://x.com/', Icon: XIcon },
  { value: 'YouTube', label: '유튜브', prefix: 'https://youtube.com/@', Icon: YouTubeIcon },
];

function createLocalId() {
  return crypto.randomUUID();
}

function getServiceMeta(service: ServiceValue | '') {
  return SERVICE_OPTIONS.find((option) => option.value === service) ?? null;
}

function SortableItem({
  item,
  onServiceChange,
  onAccountChange,
  onRemove,
  hasError,
}: {
  item: LinkItem;
  onServiceChange: (localId: string, service: ServiceValue | '') => void;
  onAccountChange: (localId: string, account: string) => void;
  onRemove: (localId: string) => void;
  hasError: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: item.localId,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const serviceMeta = getServiceMeta(item.service);

  return (
    <Box ref={setNodeRef} style={style}>
      <div className={`paper ${styles.paper}`}>
        <Stack direction="row" gap={1.5} alignItems="center">
          <Box
            {...attributes}
            {...listeners}
            sx={{
              display: 'flex',
              alignItems: 'center',
              cursor: 'grab',
              flexShrink: 0,
            }}
          >
            <DragIndicatorIcon />
          </Box>

          <Select
            value={item.service}
            onChange={(event) => onServiceChange(item.localId, event.target.value as ServiceValue | '')}
            displayEmpty
            size="small"
            sx={{ height: 40 }}
            renderValue={(selectedValue) => {
              if (!selectedValue) {
                return <Box sx={{ width: 24, height: 24 }} />;
              }

              const selectedMeta = getServiceMeta(selectedValue as ServiceValue);

              if (!selectedMeta) {
                return <Box sx={{ width: 24, height: 24 }} />;
              }

              const SelectedIcon = selectedMeta.Icon;

              return <SelectedIcon aria-label={selectedMeta.label} sx={{ width: 24, height: 24, marginTop: 1 }} />;
            }}
          >
            {SERVICE_OPTIONS.map((option) => {
              const ServiceIcon = option.Icon;

              return (
                <MenuItem key={option.value} value={option.value}>
                  <ServiceIcon aria-label={option.label} sx={{ width: 24, height: 24 }} />
                </MenuItem>
              );
            })}
          </Select>

          <TextField
            value={item.account}
            onChange={(event) => onAccountChange(item.localId, event.target.value)}
            required
            error={hasError}
            helperText={hasError ? '서비스와 계정 정보를 모두 입력해주세요.' : undefined}
            fullWidth
            size="small"
            slotProps={{
              htmlInput: { 'aria-label': '계정' },
              input: {
                startAdornment: <InputAdornment position="start">{serviceMeta?.prefix ?? ''}</InputAdornment>,
              },
            }}
          />

          <Tooltip title="링크 삭제">
            <IconButton type="button" onClick={() => onRemove(item.localId)}>
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </div>
    </Box>
  );
}

type OptProps = { initialData: LinkResponse | null; initialError: string };

function toLinkItems(links: LinkResponse['links']) {
  return links.map((link) => ({
    localId: createLocalId(),
    id: link.id,
    service: link.service,
    account: link.account ?? '',
  }));
}

export default function Opt({ initialData, initialError }: OptProps) {
  const params = useParams();
  const siteName = normalizeText(params.siteName);

  const [items, setItems] = useState<LinkItem[]>(
    Array.isArray(initialData?.links) ? toLinkItems(initialData.links) : [],
  );
  const [savedItemCount, setSavedItemCount] = useState(initialData?.links?.length ?? 0);
  const [isSaving, setIsSaving] = useState(false);
  const validItems = items.filter((item) => item.service && item.account.trim());
  const isSaveDisabled = isSaving || (validItems.length === 0 && !(items.length === 0 && savedItemCount > 0));
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
  );

  const sortableIds = useMemo(() => items.map((item) => item.localId), [items]);

  function handleAdd() {
    setItems((previousItems) => [
      ...previousItems,
      {
        localId: createLocalId(),
        id: null,
        service: '',
        account: '',
      },
    ]);
  }

  function handleRemove(localId: string) {
    setItems((previousItems) => previousItems.filter((item) => item.localId !== localId));
  }

  function handleServiceChange(localId: string, service: ServiceValue | '') {
    setItems((previousItems) =>
      previousItems.map((item) =>
        item.localId === localId
          ? {
              ...item,
              service,
            }
          : item,
      ),
    );
  }

  function handleAccountChange(localId: string, account: string) {
    setItems((previousItems) =>
      previousItems.map((item) =>
        item.localId === localId
          ? {
              ...item,
              account,
            }
          : item,
      ),
    );
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    setItems((previousItems) => {
      const oldIndex = previousItems.findIndex((item) => item.localId === active.id);
      const newIndex = previousItems.findIndex((item) => item.localId === over.id);

      if (oldIndex < 0 || newIndex < 0) {
        return previousItems;
      }

      return arrayMove(previousItems, oldIndex, newIndex);
    });
  }

  async function handleSave() {
    if (isSaveDisabled) return;
    try {
      setErrorMessage('');
      setIsSaving(true);

      const response = await fetch('/api/manage/design/blog/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          links: validItems.map((item) => ({
            service: item.service,
            account: item.account.trim(),
          })),
        }),
      });

      const result = (await response.json()) as LinkResponse | { error?: string };

      if (!response.ok) {
        throw new Error(
          'error' in result ? result.error || '소셜 링크 저장에 실패했습니다.' : '소셜 링크 저장에 실패했습니다.',
        );
      }

      if (!('links' in result) || !Array.isArray(result.links)) {
        throw new Error('소셜 링크 저장에 실패했습니다.');
      }

      setSavedItemCount(result.links.length);
      setItems(
        result.links.map((link) => ({
          localId: createLocalId(),
          id: link.id,
          service: link.service,
          account: link.account ?? '',
        })),
      );
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '소셜 링크 저장에 실패했습니다.');
      } else {
        setErrorMessage('소셜 링크 저장에 실패했습니다.');
      }
      setIsErrorDialogOpen(true);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Container pageTitle="블로그 디자인 설정" pageBack={`/${siteName}/manage`} menu="design">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']}`}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
          >
            <Stack gap={3}>
              {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
              <FormErrorDialog
                open={isErrorDialogOpen}
                title={errorMessage === '빈 데이터가 있습니다.' ? '소셜 링크' : null}
                messages={errorMessage ? [errorMessage] : []}
                onClose={() => setIsErrorDialogOpen(false)}
              />

              <p className="alert info" style={{ paddingTop: 23 }}>
                <InfoOutlineRoundedIcon />
                <span>순서를 변경 또는 링크 추가시 반드시 저장 버튼을 누르셔야 저장됩니다.</span>
              </p>

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                  <Stack gap={1.5}>
                    {items.map((item) => (
                      <SortableItem
                        key={item.localId}
                        item={item}
                        onServiceChange={handleServiceChange}
                        onAccountChange={handleAccountChange}
                        onRemove={handleRemove}
                        hasError={Boolean(errorMessage) && (!item.service || !item.account.trim())}
                      />
                    ))}
                  </Stack>
                </SortableContext>
              </DndContext>

              <Stack justifyContent="space-between" direction="row" sx={{ p: isMobile ? 2 : 0 }}>
                <button type="button" className="button medium action" onClick={handleAdd}>
                  링크 추가
                </button>
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-action']}`}>
                    <button type="submit" className={`button ${styles.button}`} disabled={isSaveDisabled}>
                      {isSaving ? <LoadingIndicator size={20} /> : null}
                      저장
                    </button>
                  </div>
                ) : (
                  <button type="submit" className="button medium submit" disabled={isSaveDisabled}>
                    {isSaving ? <LoadingIndicator size={20} /> : null}
                    저장
                  </button>
                )}
              </Stack>
            </Stack>
          </form>
        </div>
      </div>
    </Container>
  );
}
