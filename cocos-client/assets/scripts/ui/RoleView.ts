import { _decorator, Component, Button, Label, Node, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { NpcId } from '../data/GameConfigs';
import { GameApp } from './GameApp';

const { ccclass, property } = _decorator;

/** 道体属性、三槽装备与识人录。所有状态来自 GameEngine / EventBus。 */
@ccclass('RoleView')
export class RoleView extends Component {
  @property(Label) bodyLabel: Label | null = null;
  @property(Label) equipmentLabel: Label | null = null;
  @property(Label) npcLabel: Label | null = null;
  @property(Button) taixuButton: Button | null = null;
  @property(Button) steleButton: Button | null = null;
  @property(Button) cuijiuButton: Button | null = null;
  @property(Node) npcRedDot: Node | null = null;
  @property(Node) dialogNode: Node | null = null;
  @property(Label) dialogLabel: Label | null = null;
  @property(Label) dialogRelationshipLabel: Label | null = null;
  @property([Button]) topicButtons: Button[] = [];
  @property([Button]) optionButtons: Button[] = [];
  @property([Label]) topicLabels: Label[] = [];
  @property([Label]) optionLabels: Label[] = [];
  @property(Button) closeDialogButton: Button | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];

  onEnable(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
    };
    bind(this.taixuButton?.node, () => this.onClickNpc(null, 'taixu'));
    bind(this.steleButton?.node, () => this.onClickNpc(null, 'stele'));
    bind(this.cuijiuButton?.node, () => this.onClickNpc(null, 'cuijiu'));
    bind(this.closeDialogButton?.node, () => this.onCloseDialog());
    this.topicButtons.forEach((btn, idx) => bind(btn?.node, () => {
      const topic = GameApp.instance?.engine.getRoleView().dialog.topics[idx];
      if (topic) this.onClickTopic(null, topic.id);
    }));
    this.optionButtons.forEach((btn, idx) => bind(btn?.node, () => {
      const option = GameApp.instance?.engine.getRoleView().dialog.options[idx];
      if (option) this.onClickOption(null, option.key);
    }));
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  onDisable(): void {
    this.unbindEvents();
    this.unsub?.();
    this.unsub = null;
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
  }

  onClickNpc(_ev: unknown, id: string): void { GameApp.instance?.engine.talkToNpc(id as NpcId); }

  onClickTopic(ev: unknown, id: string): void {
    const engine = GameApp.instance?.engine;
    const npcId = engine?.getRoleView().dialog.npcId;
    if (engine && npcId) engine.activateNpcTopic(npcId, id);
    void ev;
  }

  onClickOption(ev: unknown, key: string): void {
    const engine = GameApp.instance?.engine;
    const npcId = engine?.getRoleView().dialog.npcId;
    if (engine && npcId) engine.chooseNpcOption(npcId, key);
    void ev;
  }

  onCloseDialog(): void {
    GameApp.instance?.engine.closeNpcDialog();
  }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getRoleView();
    if (this.bodyLabel) this.bodyLabel.string = view.bodyText;
    if (this.equipmentLabel) this.equipmentLabel.string = view.equipmentText;
    if (this.npcLabel) {
      this.npcLabel.string = view.npcText;
      this.npcLabel.color = new Color().fromHEX(view.npcUnread ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY);
    }
    if (this.taixuButton) this.taixuButton.interactable = view.taixuAvailable;
    if (this.steleButton) this.steleButton.interactable = view.steleAvailable;
    if (this.cuijiuButton) this.cuijiuButton.interactable = view.cuijiuAvailable;
    if (this.npcRedDot) this.npcRedDot.active = view.npcUnread;
    const dialog = view.dialog;
    const inDialog = dialog.npcId !== null;
    if (this.bodyLabel) this.bodyLabel.node.active = !inDialog;
    if (this.equipmentLabel) this.equipmentLabel.node.active = !inDialog;
    if (this.npcLabel) this.npcLabel.node.active = !inDialog;
    if (this.dialogNode) this.dialogNode.active = inDialog;
    if (this.dialogLabel) this.dialogLabel.string = dialog.text;
    if (this.dialogRelationshipLabel) this.dialogRelationshipLabel.string = dialog.relationshipText;
    const topics = dialog.topics.slice(0, 6);
    this.topicButtons.forEach((button, i) => {
      const topic = topics[i];
      button.node.active = !!topic;
      button.interactable = !!topic && topic.unlocked;
      if (this.topicLabels[i] && topic) this.topicLabels[i].string = `${topic.heard ? '· ' : ''}${topic.name}${topic.available ? '' : '（未启）'}`;
    });
    const options = dialog.options.slice(0, 6);
    this.optionButtons.forEach((button, i) => {
      const option = options[i];
      button.node.active = !!option;
      button.interactable = !!option && !option.disabled;
      if (this.optionLabels[i] && option) this.optionLabels[i].string = option.label;
    });
    if (this.closeDialogButton) this.closeDialogButton.interactable = dialog.npcId !== null;
  }
}
