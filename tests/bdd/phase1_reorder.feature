@phase1 @e5 @api @regression
Feature: Robust reorder API (E5)
  In order to persist drag-and-drop ordering safely
  As a user
  I want reorder to be validated, atomic, and predictable

  Background:
    Given the API server is running

  @negative
  Scenario: Reorder rejects duplicate ids
    When I PUT "/api/todos/reorder" with JSON:
      | orderedIds | [1,1] |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"

  @negative
  Scenario: Reorder rejects unknown ids with 400 BAD_REQUEST
    When I PUT "/api/todos/reorder" with JSON:
      | orderedIds | [1,99] |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.details.unknownIds "[99]"

  @negative
  Scenario: Reorder rejects missing ids with 409 CONFLICT
    When I PUT "/api/todos/reorder" with JSON:
      | orderedIds | [1] |
    Then the response status should be 409
    And the response JSON should contain error.code "CONFLICT"
    And the response JSON should contain error.details.missingIds "[2]"

  @positive
  Scenario: Reorder succeeds with full set and returns orderedIds
    When I PUT "/api/todos/reorder" with JSON:
      | orderedIds | [2,1] |
    Then the response status should be 200
    And the response JSON should contain success true
    And the response JSON should contain orderedIds "[2,1]"
