import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  findNodeHandle,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  NONE_ADDABLE,
  NOT_SUPPORTED_NOTE,
  songsPhrase,
  type DuplicateChoice,
} from '../domain/services/ImportService';
import { MIN_TOUCH, useTheme, type Theme } from './theme';
import type { ImportStep } from './useImport';

interface Props {
  step: ImportStep;
  onAdd: () => void;
  onCancel: () => void;
  onChoose: (choice: DuplicateChoice, applyToAll: boolean) => void;
  onDismiss: () => void;
}

function Button(props: {
  theme: Theme;
  label: string;
  onPress: () => void;
  primary?: boolean;
  hint?: string;
}) {
  const { theme, label, onPress, primary, hint } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={[
        styles.button,
        primary
          ? { backgroundColor: theme.primary }
          : [styles.outlined, { borderColor: theme.hairline }],
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          { color: primary ? theme.onPrimary : theme.primary },
        ]}
      >
        {label}
      </Text>
      {hint ? (
        <Text
          style={[
            styles.hint,
            { color: primary ? theme.onPrimary : theme.inkSecondary },
          ]}
        >
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The import sheet (EXPERIENCE.md, pickers-and-import#import). */
export function ImportSheet({
  step,
  onAdd,
  onCancel,
  onChoose,
  onDismiss,
}: Props) {
  const theme = useTheme();
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  const [all, setAll] = useState(false);
  const stepKey = step.kind === 'duplicate' ? `dup-${step.index}` : step.kind;

  // VoiceOver focus moves to the sheet title on every step and stays inside (REQ-44).
  useEffect(() => {
    setAll(false);
    const handle = findNodeHandle(titleRef.current);
    if (handle) {
      AccessibilityInfo.setAccessibilityFocus(handle);
    }
  }, [stepKey]);

  if (step.kind === 'idle') {
    return null;
  }

  let title = '';
  let subtitle: string | null = null;
  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step.kind === 'confirm') {
    const { plan } = step;
    const none = plan.supportedCount === 0;
    title = none
      ? NONE_ADDABLE
      : `Add ${songsPhrase(plan.supportedCount)} to Sangeet?`;
    subtitle = none
      ? null
      : plan.unsupportedCount > 0
      ? `${plan.unsupportedCount} ${
          plan.unsupportedCount === 1 ? 'file' : 'files'
        } can’t be added.`
      : 'From AirDrop or Files. They’ll be copied into your Sangeet folder.';
    body = plan.items.map(item => (
      <View
        key={item.file.id}
        accessible
        accessibilityLabel={
          item.supported
            ? item.duplicate
              ? `${item.file.name}, already in Sangeet`
              : item.file.name
            : `${item.file.name}. ${NOT_SUPPORTED_NOTE}`
        }
        style={[styles.row, { borderColor: theme.hairline }]}
      >
        <Text style={[styles.rowName, { color: theme.ink }]}>
          {item.file.name}
        </Text>
        {!item.supported ? (
          <Text style={[styles.rowNote, { color: theme.critical }]}>
            {NOT_SUPPORTED_NOTE}
          </Text>
        ) : item.duplicate ? (
          <Text style={[styles.rowNote, { color: theme.inkSecondary }]}>
            Already in Sangeet
          </Text>
        ) : null}
      </View>
    ));
    footer = none ? (
      <Button theme={theme} label="OK" primary onPress={onCancel} />
    ) : (
      <>
        <Button theme={theme} label="Cancel" onPress={onCancel} />
        <Button
          theme={theme}
          label={`Add ${songsPhrase(plan.supportedCount)}`}
          primary
          onPress={onAdd}
        />
      </>
    );
  } else if (step.kind === 'duplicate') {
    const item = step.plan.items.find(
      i => i.file.id === step.dupIds[step.index],
    );
    const name = item?.file.name ?? '';
    // Duplicates already answered keep their answer; "all" covers only the rest.
    const remaining = step.dupIds.length - step.index;
    title = `“${name}” is already in Sangeet`;
    subtitle = 'What would you like to do?';
    footer = (
      <>
        {remaining > 1 ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: all }}
            accessibilityLabel={`Do this for all ${remaining} duplicates`}
            onPress={() => setAll(!all)}
            style={styles.check}
          >
            <View
              style={[
                styles.box,
                {
                  borderColor: theme.primary,
                  backgroundColor: all ? theme.primary : theme.card,
                },
              ]}
            >
              {all ? <Text style={{ color: theme.onPrimary }}>✓</Text> : null}
            </View>
            <Text style={[styles.rowName, { color: theme.ink }]}>
              {`Do this for all ${remaining} duplicates`}
            </Text>
          </Pressable>
        ) : null}
        <Button
          theme={theme}
          label="Keep both"
          hint={`Recommended, adds “${item?.keepBothName ?? ''}”`}
          primary
          onPress={() => onChoose('keep-both', all)}
        />
        <Button
          theme={theme}
          label="Replace"
          hint="Overwrites; playlists and favourites keep working"
          onPress={() => onChoose('replace', all)}
        />
        <Button
          theme={theme}
          label="Skip"
          onPress={() => onChoose('skip', all)}
        />
      </>
    );
  } else if (step.kind === 'progress') {
    const { done, total } = step.progress;
    title = 'Adding songs…';
    body = (
      <View style={styles.progress}>
        <ActivityIndicator color={theme.primary} />
        <Text
          testID="import-progress"
          accessibilityLiveRegion="polite"
          style={[styles.rowName, { color: theme.ink }]}
        >
          {total > 0 ? `${done} of ${total}` : 'Starting…'}
        </Text>
      </View>
    );
  } else {
    title = step.message;
    footer = <Button theme={theme} label="OK" primary onPress={onDismiss} />;
  }

  const head = (
    <View ref={titleRef} accessible style={styles.head}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.ink }]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.inkSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Modal
      transparent
      visible
      animationType="slide"
      onRequestClose={
        step.kind === 'confirm' || step.kind === 'duplicate'
          ? onCancel
          : step.kind === 'error'
          ? onDismiss
          : undefined
      }
    >
      <View style={styles.scrim}>
        <View
          testID="import-sheet"
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.card }]}
        >
          {body ? (
            <>
              {head}
              <ScrollView style={styles.list} testID="import-list">
                {body}
              </ScrollView>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </>
          ) : (
            // No list: the whole sheet scrolls, so large text never clips a button (REQ-44).
            <ScrollView
              testID="import-scroll"
              contentContainerStyle={styles.all}
            >
              {head}
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** "Added 3 songs" (E02-REQ-30). Announced to VoiceOver, hidden by the timer. */
export function ImportToast({ message }: { message: string | null }) {
  const theme = useTheme();
  useEffect(() => {
    if (message) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
  if (!message) {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      testID="import-toast"
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: theme.ink }]}
    >
      <Text style={[styles.toastText, { color: theme.page }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 12,
  },
  head: { gap: 4 },
  all: { gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 15 },
  list: { flexGrow: 0, flexShrink: 1 },
  row: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  rowName: { fontSize: 17, flexShrink: 1 },
  rowNote: { fontSize: 15, marginTop: 2 },
  progress: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  footer: { gap: 8 },
  button: {
    minHeight: MIN_TOUCH,
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { fontSize: 13, textAlign: 'center' },
  outlined: { borderWidth: 1 },
  buttonText: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
  check: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  box: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 32,
    borderRadius: 16,
    padding: 14,
  },
  toastText: { fontSize: 17, textAlign: 'center' },
});
