import type { PropType, Ref } from "vue";
import type { Calendar, CalendarConfig, EventInput } from "@octolo/js-calendar";
import type { PickerOptions, RangeValue } from "@octolo/js-calendar-pickers";
export declare function useCalendar(host: Ref<HTMLElement | null>, config: () => CalendarConfig | undefined, events?: () => EventInput[] | undefined, onReady?: (calendar: Calendar) => void): import("vue").ShallowRef<Calendar | undefined, Calendar | undefined>;
export declare const JsCalendar: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    config: PropType<CalendarConfig>;
    events: PropType<EventInput[]>;
}>, () => import("vue").VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, ("ready" | "event-click" | "event-update")[], "ready" | "event-click" | "event-update", import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    config: PropType<CalendarConfig>;
    events: PropType<EventInput[]>;
}>> & Readonly<{
    onReady?: ((...args: any[]) => any) | undefined;
    "onEvent-click"?: ((...args: any[]) => any) | undefined;
    "onEvent-update"?: ((...args: any[]) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
export declare const JsDatePicker: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    config: {
        type: PropType<PickerOptions<string>>;
        required: true;
    };
}>, () => import("vue").VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, "change"[], "change", import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    config: {
        type: PropType<PickerOptions<string>>;
        required: true;
    };
}>> & Readonly<{
    onChange?: ((...args: any[]) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
export declare const JsDateRangePicker: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    config: {
        type: PropType<PickerOptions<RangeValue>>;
        required: true;
    };
}>, () => import("vue").VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, "change"[], "change", import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    config: {
        type: PropType<PickerOptions<RangeValue>>;
        required: true;
    };
}>> & Readonly<{
    onChange?: ((...args: any[]) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
