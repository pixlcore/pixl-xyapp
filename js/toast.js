// Joe's Toast Notification System

var Toaster = {
	
	toast(args) {
		// show toast notification
		var self = this;
		var { type, icon, msg, lifetime, loc } = args;
		var timer = null;
		
		var role = 'alert';
		if ((type == 'success') || (type == 'info')) role = 'status';
		
		var html = '';
		html += '<div class="toast ' + type + '" style="display:none" role="' + role + '" aria-atomic="true">';
			html += '<i class="mdi mdi-' + icon + '"></i>';
			html += '<span>' + msg + '</span>';
		html += '</div>';
		
		var $toast = $(html);
		$toast.data('type', type);
		$toast.data('date', hires_time_now());
		
		var $toaster = $('#toaster');
		var $slot = $toaster.find('> div.toaster_slot.slot_type_' + type);
		var insert = $toaster.hasClass('top') ? 'prepend' : 'append';
		
		if (!$slot.length) {
			$slot = $('<div></div>').addClass('toaster_slot slot_type_' + type).data('type', type);
		}
		else {
			$slot.detach();
		}
		
		// Move the active slot and its newest toast to the anchored edge.
		$toaster[insert]( $slot );
		
		// force dom update for transition reset
		$slot.width();
		
		$slot[insert]( $toast );
		
		this.updateSlot(type);
		
		$toast.fadeIn(250);
		$toast.on('click', function(event) {
			if (event.altKey) { 
				// altKey = remove ALL toasts in slot
				if (app.onToastClick) $slot.children().each( function() {
					// Only the clicked card has a pointer location.
					app.onToastClick( $(this), (this === event.currentTarget) ? event : undefined );
				} );
				$slot.remove(); 
				return; 
			}
			if ($slot.hasClass('stacked')) {
				// unstack if currently stacked
				return self.unstack(type);
			}
			if (timer) clearTimeout(timer);
			
			if (app.onToastClick) app.onToastClick($toast, event);
			$toast.fadeOut( 250, function() { $(this).remove(); self.updateSlot(type); } );
			
			if (loc) {
				$toast.addClass('clicky');
				if (typeof(loc) == 'function') loc();
				else if (typeof(loc) == 'string') Nav.go(loc);
			}
		} );
		
		if ((type == 'success') || (type == 'info') || lifetime) {
			if (!lifetime) lifetime = 8;
			
			timer = setTimeout( function() {
				$toast.fadeOut( 500, function() { $(this).remove(); self.updateSlot(type); } );
			}, lifetime * 1000 );
		}
	},
	
	unstack(type) {
		// unstack all toasts in named slot
		var $toaster = $('#toaster');
		var $slot = $toaster.find('> div.toaster_slot.slot_type_' + type);
		if (!$slot.length) return;
		
		$slot.removeClass('stacked').children().removeClass('under');
	},
	
	getLimits() {
		// Resolve the current limits, including defaults for older user records.
		return {
			max_stacked: app.user?.toast_max_stacked || config.default_user_prefs?.toast_max_stacked || 8,
			max_unstacked: app.user?.toast_max_unstacked || config.default_user_prefs?.toast_max_unstacked || 2
		};
	},
	
	updateSlot(type) {
		// update toasts in named slot
		var { max_stacked, max_unstacked } = this.getLimits();
		var $toaster = $('#toaster');
		var $slot = $toaster.find('> div.toaster_slot.slot_type_' + type);
		if (!$slot.length) return;
		
		// Process newest first at either edge, and discard from the old end.
		var $children = $slot.children();
		if (!$toaster.hasClass('top')) [].reverse.call($children);
		$children.slice(max_stacked).remove();
		$children = $children.slice(0, max_stacked);
		
		// Store the depth of each card for both CSS stacking directions.
		if ($children.length > max_unstacked) {
			var scale = 1.0;
			
			$children.each( function(idx) {
				$(this).toggleClass('under', idx > 0).css({
					'--toast-scale': scale,
					'--toast-overlap': (-30 - idx) + 'px',
					'--toast-layer': $children.length - idx
				});
				scale *= 0.9;
			});
			
			$slot.addClass('stacked').css('--toast-stack-margin', Math.floor($children.length * 11 * scale) + 'px');
		}
		else if ($children.length) {
			// rack 'em
			this.unstack(type);
		}
		else {
			// all gone
			$slot.remove();
		}
	},
	
	update(loc) {
		// Keep the CSS position and the DOM order in sync, even on logged-out pages.
		loc = loc || app.user?.toast_loc;
		if (!/^(top|bottom)_(left|inset|right)$/.test(loc)) loc = 'bottom_left';
		var $toaster = $('#toaster');
		var $slots = $toaster.children('.toaster_slot');
		var top = loc.startsWith('top_');
		
		if (top != $toaster.hasClass('top')) {
			// Move the same nodes so pending animations, timers and click handlers survive.
			$slots.get().reverse().forEach( slot => {
				slot.append( ...Array.from(slot.children).reverse() );
				$toaster[0].append(slot);
			});
			$toaster.toggleClass('top', top);
		}
		
		$('body').removeClass( (dummy, old) => old.split(/\s+/).filter( c => c.startsWith('toast_') ) ).addClass('toast_' + loc);
		
		// A position change alone should keep manually expanded slots open.
		var limits = this.getLimits();
		if ((limits.max_stacked != this.limits?.max_stacked) || (limits.max_unstacked != this.limits?.max_unstacked)) {
			this.limits = limits;
			$slots.each( (idx, slot) => this.updateSlot($(slot).data('type')) );
		}
	}
	
};
