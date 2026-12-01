import 'package:flutter/material.dart';

import '../../../../core/format/formatters.dart';

/// Isian tanggal `YYYY-MM-DD`.
class DateField extends FormField<String> {
  DateField({
    super.key,
    required String label,
    required String? value,
    required ValueChanged<String?> onChanged,
    DateTime? firstDate,
    DateTime? lastDate,
    String? errorText,
    super.validator,
  }) : super(
         initialValue: value,
         builder: (state) {
           final context = state.context;
           Future<void> pick() async {
             final initial =
                 DateTime.tryParse(state.value ?? '') ??
                 (lastDate != null && lastDate.isBefore(DateTime.now())
                     ? lastDate
                     : DateTime.now());
             final picked = await showDatePicker(
               context: context,
               initialDate: initial,
               firstDate: firstDate ?? DateTime(1920),
               lastDate: lastDate ?? DateTime(DateTime.now().year + 5),
             );
             if (picked == null) return;
             final formatted =
                 '${picked.year.toString().padLeft(4, '0')}-'
                 '${picked.month.toString().padLeft(2, '0')}-'
                 '${picked.day.toString().padLeft(2, '0')}';
             state.didChange(formatted);
             onChanged(formatted);
           }

           return Semantics(
             button: true,
             label: label,
             value: state.value == null
                 ? 'Belum dipilih'
                 : formatPlainDate(state.value),
             onTap: () {
               pick();
             },
             child: InkWell(
               onTap: pick,
               borderRadius: BorderRadius.circular(10),
               child: InputDecorator(
                 isEmpty: state.value == null,
                 decoration: InputDecoration(
                   labelText: label,
                   errorText: state.errorText ?? errorText,
                   suffixIcon: const Icon(Icons.calendar_today_outlined),
                 ),
                 child: Text(
                   state.value == null ? '' : formatPlainDate(state.value),
                 ),
               ),
             ),
           );
         },
       );
}
